import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Scene } from '@babylonjs/core/scene';
import type { CombatLabHex, CombatLabTile } from '@warwrit/protocol';
import bankUrl from '../../../../assets/art/combat/mill-generator/rock-bank.webp';
import dampGrass from '../../../../assets/art/combat/mill-generator/damp-grass.webp';
import { createBattleShadow } from './battle-shadow.js';
import mudUrl from '../../../../assets/art/combat/readable-terrain-2026-10-16/mud.webp';
import fireUrl from '../../../../assets/art/combat/readable-terrain-2026-10-16/fire.webp';
import fireCrescentUrl from '../../../../assets/art/combat/readable-terrain-2026-10-16/fire-crescent.webp';
import fireStubsUrl from '../../../../assets/art/combat/readable-terrain-2026-10-16/fire-stubs.webp';
import { inkEarthShader } from './ink-earth-shader.js';
import cobbleDetail from '../../../../assets/art/combat/readable-terrain-2026-10-16/paving.webp';
import dirt from '../../../../assets/art/combat/readable-terrain-2026-10-16/ink-yard-earth.webp';
import rubbleUrl from '../../../../assets/art/combat/readable-terrain-2026-10-16/yard-fringe.webp';
import {
  createBattleSurface,
  createBattleTerrain as createTerrainMap,
  type BattleTerrainCell,
} from '../renderer/battle-terrain.js';
import { naturalTextureShader } from '../renderer/terrain-material.js';
import { CAMERA_ELEVATION as DEFAULT_ELEVATION } from '../renderer/three-quarter-camera.js';
import { BATTLE_HEX_RADIUS, BATTLE_LAYOUT, battleHexToWorld } from './battle-layout.js';
import { fieldProps } from './battlefield-art.js';

const GROUND_TEXTURE_WORLD_SIZE = 5.6;
const key = ({ q, r }: CombatLabHex) => `${q},${r}`;

type GroundComposition = {
  readonly texture: Texture;
  readonly track?: Texture;
  readonly center: Vector2;
  readonly size: Vector2;
  readonly reference: Vector2;
  readonly crop: Vector4;
  readonly amount: number;
  readonly paintedField?: boolean;
  readonly elevation?: number | undefined;
};

type Palette = { readonly day: Color3; readonly night: Color3 };

function groundMaterial(
  name: string,
  texture: Texture,
  palette: Palette,
  surface: 'plain' | 'mud' | 'fire' | 'blocked',
  scene: Scene,
  earthTextures: { readonly base: Texture; readonly detail: Texture; readonly bank: Texture },
  composition: GroundComposition,
): ShaderMaterial {
  const CAMERA_ELEVATION = composition.elevation ?? DEFAULT_ELEVATION;
  const result = new ShaderMaterial(
    name,
    scene,
    {
      vertexSource: `precision highp float;
        attribute vec3 position,normal; attribute float relief;
        uniform mat4 worldViewProjection,world; varying vec3 worldPoint,worldNormal; varying vec2 cellPoint; varying float reliefStrength;
        void main(){ worldPoint=(world*vec4(position,1.0)).xyz; worldNormal=(world*vec4(normal,0.0)).xyz; cellPoint=position.xz; reliefStrength=relief; gl_Position=worldViewProjection*vec4(position,1.0); }`,
      fragmentSource: `precision highp float;
        varying vec3 worldPoint,worldNormal; varying vec2 cellPoint; varying float reliefStrength; uniform sampler2D terrainMap,earthMap,detailMap,siteMap,bankMap,trackMap;
        uniform vec3 tint,lighting,earthTint,cameraEye; uniform float detailScale,blendSurface,siteAmount,paintedField,paintedSurfaceMix;
        uniform vec2 siteCenter,siteSize,siteReference; uniform vec4 siteCrop;
        ${naturalTextureShader}
        ${inkEarthShader}
        void main(){
          // Real earth carries its material up the bank; only the painted apron projects onto y=0.
          vec3 ray=worldPoint-cameraEye;
          vec2 projectedGround=(cameraEye+ray*(-cameraEye.y/min(ray.y,-0.001))).xz;
          vec2 groundUv=mix(projectedGround,worldPoint.xz,reliefStrength)/${GROUND_TEXTURE_WORLD_SIZE};
          vec2 worldUv=groundUv*detailScale;
          vec3 color;
          // Terrain patches have ragged soil transitions; the optional grid owns exact cell edges.
          vec2 point=abs(cellPoint);
          float edge=max(point.x,point.x*0.5+point.y*0.8660254)/${BATTLE_LAYOUT.spacing / 2};
          float coverage=(1.0-smoothstep(0.60,1.05,edge+(landNoise(groundUv*9.0)-0.5)*0.28))*(1.0-smoothstep(0.95,1.0,edge))*blendSurface;
          float imageScale=siteReference.y/max(dot(ray,vec3(0.0,-${Math.sin(CAMERA_ELEVATION)},${Math.cos(CAMERA_ELEVATION)})),0.001);
          vec2 imagePoint=vec2(siteReference.x+ray.x*imageScale,
            dot(ray,vec3(0.0,${Math.cos(CAMERA_ELEVATION)},${Math.sin(CAMERA_ELEVATION)}))*imageScale);
          if (paintedField > 0.5) {
            // Fixed orthographic axes also map the camera-facing apron behind the field.
            imagePoint=vec2(worldPoint.x,worldPoint.y*${Math.cos(CAMERA_ELEVATION)}+worldPoint.z*${Math.sin(CAMERA_ELEVATION)});
          }
          vec2 siteUv=(imagePoint-siteCenter)/siteSize+0.5;
          vec2 boundedSiteUv=mix(siteCrop.xy,siteCrop.zw,clamp(siteUv,0.0,1.0));
          if (paintedField > 0.5) {
            // Calm high-frequency brushwork under orders while keeping the perimeter in focus.
            float centre=1.0-smoothstep(0.2,0.5,length((siteUv-0.5)*vec2(1.0,0.82)));
            color=linearizeRGB(texture2D(siteMap,boundedSiteUv,centre*0.88).rgb);
            ${
              composition.track
                ? `vec4 track=texture2D(trackMap,boundedSiteUv);
              float wear=landNoise(imagePoint*2.7)*0.58+landNoise(imagePoint*12.0)*0.42;
              color=mix(color,linearizeRGB(track.rgb)*(0.75+0.46*wear),track.a*smoothstep(0.01,0.5,wear));`
                : ''
            }
            if (paintedSurfaceMix > 0.0) {
              vec2 patchUv=cellPoint/${BATTLE_LAYOUT.spacing};
              // Sample across neighbouring wet hexes so a bank reads as one deposit of silt.
              if(${surface === 'mud'}){
                vec2 bank=worldPoint.xz*vec2(0.18,0.27);
                float wet=landNoise(bank*3.1)+landNoise(bank*8.0)*0.4;
                color=mix(color,color*vec3(0.34,0.43,0.55)+vec3(0.019,0.023,0.032),coverage*smoothstep(0.12,0.91,wet));
                patchUv=fract(bank+wet*0.13)-0.5;
              }
              vec4 patchColor=texture2D(terrainMap,clamp(patchUv+0.5,0.0,1.0));
              color=mix(color,linearizeRGB(patchColor.rgb)*tint,coverage*paintedSurfaceMix*patchColor.a);
            }
          } else {
            float siteEdge=min(min(siteUv.x,1.0-siteUv.x),min(siteUv.y,1.0-siteUv.y));
            float siteCoverage=smoothstep(0.0,0.14,siteEdge+(landNoise(groundUv*0.8)-0.5)*0.04)*smoothstep(0.0,0.03,siteEdge);
            float siteWeight=siteAmount*siteCoverage;
            vec3 siteSample=textureLod(siteMap,boundedSiteUv,3.0).rgb;
            vec3 siteColor=linearizeRGB(siteSample);
            float pavingMass=landNoise(groundUv*0.7+vec2(4.2,17.5));
            float authoredStone=smoothstep(0.72,0.88,siteSample.g/max(siteSample.r,0.01));
            float detailWeight=mix(smoothstep(0.58,0.8,pavingMass)*0.75,
              smoothstep(0.22,0.8,authoredStone+(pavingMass-0.5)*0.45),siteWeight);
            vec3 earth=inkEarth(groundUv,detailWeight);
            float siteLuma=max(dot(siteColor,vec3(0.2126,0.7152,0.0722)),0.01);
            vec3 wash=mix(vec3(1.0),siteColor/siteLuma,siteWeight*0.08);
            float tone=mix(1.0,clamp(siteLuma/0.11,0.75,1.25),siteWeight*0.5);
            // Two independent world scales break repeated motifs without stretching ink marks.
            vec3 patchColor=mix(naturalTile(terrainMap,worldUv),
              naturalTile(terrainMap,worldUv*0.61+vec2(19.7,6.4)),0.38);
            color=mix(earth*wash*tone*earthTint,patchColor*tint,coverage);
          }
          // The finite field carries its shared-corner relief. Keep the camera-facing apron at its flat base value.
          vec3 surfaceNormal=normalize(worldNormal);
          surfaceNormal*=sign(surfaceNormal.y);
          vec3 upperLeftLight=normalize(vec3(-0.46,0.82,0.34));
          float slopeWeight=reliefStrength;
          float flatLight=dot(vec3(0.0,1.0,0.0),upperLeftLight);
          float reliefLight=clamp(1.0+(dot(surfaceNormal,upperLeftLight)-flatLight)*2.5,0.58,1.25);
          color*=mix(1.0,reliefLight,slopeWeight);
          // Exposed earth belongs to actual sloping faces, rather than a painted height decal.
          // Only a cut facing the viewer exposes stone. The far slope stays in grass.
          float bank=smoothstep(0.025,0.19,-surfaceNormal.z+surfaceNormal.x*0.26)*slopeWeight;
          float level=worldPoint.y/${BATTLE_LAYOUT.heightStep};
          float grain=landNoise(worldPoint.xz*4.2);
          float seam=fract(level+(grain-0.5)*0.30);
          float exposed=mix(0.36,1.0,smoothstep(0.02,0.25,min(seam,1.0-seam)))*bank;
          float section=worldPoint.x*0.14+worldPoint.z*0.09;
          vec3 rock=linearizeRGB(texture2D(bankMap,vec2(section,seam*0.8+0.1)).rgb);
          color+=vec3(0.065,0.047,0.019)*clamp(level,0.0,2.0)*slopeWeight;
          color=mix(color,rock*reliefLight,exposed*(0.28+0.42*grain));
          gl_FragColor=vec4(pow(max(color*lighting,vec3(0.0)),vec3(1.0/2.2)),1.0);
        }`,
    },
    {
      attributes: ['position', 'normal', 'relief'],
      uniforms: [
        'worldViewProjection',
        'world',
        'cameraEye',
        'tint',
        'lighting',
        'detailScale',
        'earthTint',
        'blendSurface',
        'siteCenter',
        'siteSize',
        'siteReference',
        'siteCrop',
        'siteAmount',
        'paintedField',
        'paintedSurfaceMix',
      ],
      samplers: ['terrainMap', 'earthMap', 'detailMap', 'siteMap', 'bankMap', 'trackMap'],
    },
  );
  result.setTexture('terrainMap', texture);
  result.setTexture('earthMap', earthTextures.base);
  result.setTexture('detailMap', earthTextures.detail);
  result.setTexture('siteMap', composition.texture);
  if (composition.track) result.setTexture('trackMap', composition.track);
  result.setTexture('bankMap', earthTextures.bank);
  result.setVector2('siteCenter', composition.center);
  result.setVector2('siteSize', composition.size);
  result.setVector2('siteReference', composition.reference);
  result.setVector4('siteCrop', composition.crop);
  result.setFloat('siteAmount', composition.amount);
  result.setFloat('paintedField', composition.paintedField ? 1 : 0);
  result.setFloat(
    'paintedSurfaceMix',
    surface === 'mud' ? 0.95 : surface === 'fire' ? 0.48 : surface === 'blocked' ? 0.3 : 0,
  );
  result.setFloat('blendSurface', surface === 'plain' ? 0 : 1);
  result.setColor3('tint', palette.day);
  result.setColor3('lighting', Color3.White());
  result.setFloat('detailScale', surface === 'mud' ? 0.9 : 1.2);

  return result;
}

function textureFor(
  url: string,
  scene: Scene,
  textures: Map<string, Texture>,
  hasAlpha = false,
): Texture {
  let texture = textures.get(url);
  if (!texture) {
    texture = new Texture(url, scene, { useSRGBBuffer: false, gammaSpace: true });
    texture.hasAlpha = hasAlpha;
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    textures.set(url, texture);
  }
  return texture;
}

function terrainSurface(tile: CombatLabTile): 'plain' | 'mud' | 'fire' | 'blocked' {
  if (tile.blocked) return 'blocked';
  return tile.terrain;
}

function addScorch(
  scene: Scene,
  center: { readonly x: number; readonly z: number },
  groundY: number,
  hex: CombatLabHex,
  material: StandardMaterial,
  seed: number,
): void {
  const radius = 0.2 + ((seed >>> 3) % 8) / 100;
  const points = 7;
  const positions = [0, 0.001, 0];
  const indices: number[] = [];
  for (let index = 0; index < points; index++) {
    const angle = (index * Math.PI * 2) / points;
    const wobble = 0.72 + (((seed >>> (index % 5)) + index * 11) % 23) / 100;
    positions.push(Math.cos(angle) * radius * wobble, 0.001, Math.sin(angle) * radius * wobble);
    indices.push(0, ((index + 1) % points) + 1, index + 1);
  }
  const mesh = new Mesh(`charred-ground:${key(hex)}`, scene);
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.normals = [];
  VertexData.ComputeNormals(positions, indices, data.normals);
  data.applyToMesh(mesh);
  mesh.position.set(center.x, groundY, center.z);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.renderingGroupId = 0;
  mesh.metadata = { combatHex: { q: hex.q, r: hex.r } };
}

export function mountBattleTerrain(
  scene: Scene,
  tiles: readonly CombatLabTile[],
  initialNight: boolean,
  composition?: GroundComposition,
): {
  readonly apron: Mesh;
  readonly terrainByHex: ReadonlyMap<string, BattleTerrainCell>;
  setNight(night: boolean): void;
} {
  const CAMERA_ELEVATION = composition?.elevation ?? DEFAULT_ELEVATION;
  const terrainByHex = createTerrainMap(tiles, BATTLE_LAYOUT);
  const textures = new Map<string, Texture>();
  const dirtTexture = textureFor(dirt, scene, textures);
  const mudTexture = textureFor(composition?.paintedField ? dampGrass : mudUrl, scene, textures);
  if (composition?.paintedField) {
    composition.texture.wrapU = Texture.CLAMP_ADDRESSMODE;
    composition.texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  }
  const earthTextures = {
    base: dirtTexture,
    // Only procedural fields sample paving. Keep the sampler bound on painted fields.
    detail: composition?.paintedField ? dirtTexture : textureFor(cobbleDetail, scene, textures),
    bank: textureFor(bankUrl, scene, textures),
  };
  const site = composition ?? {
    texture: dirtTexture,
    center: Vector2.Zero(),
    size: Vector2.One(),
    reference: new Vector2(0, 1),
    crop: new Vector4(0, 0, 1, 1),
    amount: 0,
  };
  const palettes: Record<'plain' | 'mud' | 'fire' | 'blocked', Palette> = {
    plain: { day: new Color3(0.88, 0.83, 0.75), night: new Color3(0.62, 0.65, 0.67) },
    mud: { day: new Color3(0.72, 0.63, 0.5), night: new Color3(0.47, 0.42, 0.36) },
    fire: { day: new Color3(0.16, 0.14, 0.13), night: new Color3(0.14, 0.14, 0.15) },
    blocked: { day: new Color3(0.7, 0.68, 0.64), night: new Color3(0.52, 0.56, 0.58) },
  };
  const groundMaterials = {
    plain: groundMaterial(
      'battle-ground:plain-dry-earth',
      dirtTexture,
      palettes.plain,
      'plain',
      scene,
      earthTextures,
      site,
    ),
    mud: groundMaterial(
      'battle-ground:mud-puddles',
      mudTexture,
      palettes.mud,
      'mud',
      scene,
      earthTextures,
      site,
    ),
    fire: groundMaterial(
      'battle-ground:charred-earth',
      dirtTexture,
      palettes.fire,
      'fire',
      scene,
      earthTextures,
      site,
    ),
    blocked: groundMaterial(
      'battle-ground:rubble-earth',
      dirtTexture,
      palettes.blocked,
      'blocked',
      scene,
      earthTextures,
      site,
    ),
  };
  scene.onBeforeCameraRenderObservable.add((camera) => {
    for (const material of Object.values(groundMaterials))
      material.setVector3('cameraEye', camera.position);
  });
  const centres = tiles.map(battleHexToWorld);
  const minX = Math.min(0, ...centres.map(({ x }) => x)) - BATTLE_HEX_RADIUS;
  const maxX = Math.max(0, ...centres.map(({ x }) => x)) + BATTLE_HEX_RADIUS;
  const minZ = Math.min(0, ...centres.map(({ z }) => z)) - BATTLE_HEX_RADIUS;
  const maxZ = Math.max(0, ...centres.map(({ z }) => z)) + BATTLE_HEX_RADIUS;
  const apron = MeshBuilder.CreateGround(
    'battle-ground:painted-world-apron',
    { width: maxX - minX + 24, height: maxZ - minZ + 24 },
    scene,
  );
  apron.position.set((minX + maxX) / 2, -0.04, (minZ + maxZ) / 2);
  apron.setVerticesData('relief', new Float32Array(apron.getTotalVertices()), false, 1);
  apron.material = groundMaterials.plain;
  apron.isPickable = false;
  apron.renderingGroupId = 0;
  const scorchMaterial = new StandardMaterial('battle-ground:charred-scorch', scene);
  scorchMaterial.disableLighting = true;
  scorchMaterial.diffuseColor = new Color3(0.14, 0.12, 0.11);
  scorchMaterial.specularColor = Color3.Black();
  const emberUrls = [fireUrl, fireCrescentUrl, fireStubsUrl];
  const emberMaterials = new Map<number, StandardMaterial>();
  const emberMaterial = (index: number) => {
    const existing = emberMaterials.get(index);
    if (existing) return existing;
    const material = new StandardMaterial(`battle-ground:fire-embers:${index}`, scene);
    material.diffuseTexture = textureFor(emberUrls[index]!, scene, textures, true);
    material.useAlphaFromDiffuseTexture = true;
    material.disableLighting = true;
    material.linkEmissiveWithDiffuse = true;
    material.specularColor = Color3.Black();
    material.backFaceCulling = false;
    material.disableDepthWrite = true;
    emberMaterials.set(index, material);
    return material;
  };
  const rubbleMaterial = new StandardMaterial('battle-ground:rubble-ink', scene);
  rubbleMaterial.useAlphaFromDiffuseTexture = true;
  rubbleMaterial.disableLighting = true;
  rubbleMaterial.linkEmissiveWithDiffuse = true;
  rubbleMaterial.diffuseColor = Color3.White();
  rubbleMaterial.emissiveColor = Color3.White();
  rubbleMaterial.specularColor = Color3.Black();
  rubbleMaterial.backFaceCulling = false;
  rubbleMaterial.disableDepthWrite = true;
  const landmarkMaterials = new Map<string, StandardMaterial>();

  const obstacleShadows: Array<(night: boolean) => void> = [];
  const createTile = (tile: CombatLabTile) => {
    const tileKey = key(tile);
    const point = battleHexToWorld(tile);
    const groundY = tile.height * BATTLE_LAYOUT.heightStep;
    const cell = terrainByHex.get(tileKey)!;
    const ground = createBattleSurface(`ground:${tileKey}`, cell, scene);
    ground.setVerticesData('relief', new Float32Array(ground.getTotalVertices()).fill(1), false, 1);
    ground.material = groundMaterials[terrainSurface(tile)];
    ground.isPickable = true;
    ground.renderingGroupId = 0;
    ground.metadata = { combatHex: { q: tile.q, r: tile.r } };

    if (tile.blocked) {
      const artwork = tile.object ? fieldProps(tile)[0] : undefined;
      const rubbleWidth = artwork ? Math.min(1.07, artwork.size * 0.82) * BATTLE_LAYOUT.spacing : 3;
      const rubbleHeight = artwork ? rubbleWidth : rubbleWidth * 0.5;
      const visibleCenterOffset =
        (artwork ? Math.max(0.63, artwork.pivot) - 0.5 : 0.3) * rubbleHeight;
      const rubble = MeshBuilder.CreatePlane(
        `rubble:${tileKey}`,
        {
          width: rubbleWidth,
          height: rubbleHeight,
        },
        scene,
      );
      rubble.rotation.x = CAMERA_ELEVATION;
      rubble.position.set(
        point.x,
        groundY + visibleCenterOffset * Math.cos(CAMERA_ELEVATION),
        point.z + visibleCenterOffset * Math.sin(CAMERA_ELEVATION),
      );
      let material = rubbleMaterial;
      if (artwork) {
        material =
          landmarkMaterials.get(artwork.key) ?? rubbleMaterial.clone(`landmark:${artwork.key}`);
        material.diffuseTexture = textureFor(artwork.url, scene, textures, true);
        landmarkMaterials.set(artwork.key, material);
        const shadow = createBattleShadow(scene, `landmark:${tileKey}`);
        obstacleShadows.push((night) =>
          shadow.update({ x: point.x, y: groundY, z: point.z }, rubbleWidth * 1.12, true, night),
        );
      } else {
        material.diffuseTexture = textureFor(rubbleUrl, scene, textures, true);
      }
      rubble.material = material;
      rubble.isPickable = false;
      rubble.renderingGroupId = 1;
      rubble.metadata = {
        combatHex: { q: tile.q, r: tile.r },
        combatFoot: new Vector3(point.x, groundY, point.z),
      };
    }

    if (tile.terrain === 'fire') {
      addScorch(
        scene,
        point,
        groundY,
        tile,
        scorchMaterial,
        (tile.q * 73856093) ^ (tile.r * 19349663),
      );
      const variant = ((tile.q * 73856093) ^ (tile.r * 19349663)) >>> 0;
      const emberScale = 0.62 + ((variant >>> 5) % 17) * 0.02;
      const emberWidth = BATTLE_LAYOUT.spacing * emberScale;
      const ember = MeshBuilder.CreatePlane(
        `fire-embers:${tileKey}`,
        {
          width: emberWidth,
          height: (emberWidth * 1024) / 1536,
        },
        scene,
      );
      ember.rotation.x = CAMERA_ELEVATION;
      ember.position.set(
        point.x + (((variant >>> 12) % 9) - 4) * 0.04,
        groundY + ((0.36 * emberScale) / 0.86) * Math.cos(CAMERA_ELEVATION),
        point.z + ((-0.42 + 0.36 * Math.sin(CAMERA_ELEVATION)) * emberScale) / 0.86,
      );
      ember.material = emberMaterial(variant % emberUrls.length);
      ember.isPickable = false;
      ember.renderingGroupId = 0;
      ember.metadata = ground.metadata;
    }
  };
  tiles.forEach(createTile);

  const lightByPhase = {
    day: { terrain: Color3.White(), rubble: Color3.White(), embers: Color3.White() },
    night: {
      terrain: new Color3(0.24, 0.31, 0.48),
      rubble: new Color3(0.62, 0.66, 0.72),
      embers: new Color3(0.62, 0.48, 0.39),
    },
  };
  const setNight = (night: boolean) => {
    const phase = night ? 'night' : 'day';
    const light = lightByPhase[phase];
    for (const surface of Object.keys(groundMaterials) as (keyof typeof groundMaterials)[]) {
      groundMaterials[surface].setColor3('tint', palettes[surface][phase]);
      groundMaterials[surface].setColor3('earthTint', palettes.plain[phase]);
      groundMaterials[surface].setColor3('lighting', light.terrain);
    }
    rubbleMaterial.emissiveColor = light.rubble;
    const ink = light.rubble.multiply(new Color3(0.84, 0.8, 0.73));
    for (const material of landmarkMaterials.values()) material.emissiveColor = ink;
    for (const updateShadow of obstacleShadows) updateShadow(night);
    for (const material of emberMaterials.values()) material.emissiveColor = light.embers;
  };
  setNight(initialNight);
  return { apron, terrainByHex, setNight };
}
