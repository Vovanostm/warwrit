---
name: warwrit-writer
description: Write or revise Warwrit player-facing Russian prose, board lines, dialogue, journal entries and quest outcomes. Use for the words a player reads, from one line to a complete manuscript.
---

# Write in the voice of Warwrit

Draft player text directly in Russian. Translate only on an explicit request.
Read the [writing brief](references/quest-spec.md), [language rules](../../../docs/wiki/world/writing.md),
[voice](../../../docs/wiki/world/literary-style.md) and relevant
[Поречье](../../../docs/wiki/world/porechye.md) material. Check names against
the assigned place and people. Use the [approved M1 scenes](../../../docs/wiki/economy-quests/m1-quest-texts.md)
for scale and voice.

## Choose the missing work

For an established scene, write the requested lines directly. If design is
also requested, use only the relevant guidance below. Carry the resulting
decisions into the manuscript once.

- [Paid work](../warwrit-contract-design/SKILL.md) for a delivery, fight,
  hunt or raid. Let practical risk carry a short job.
- [Story](../warwrit-story-design/SKILL.md) for a decision that changes a
  relationship, place or later job.
- [Investigation](../warwrit-investigation/SKILL.md) when the player must
  infer something. A search can be an ordinary job.

Before drafting, reconstruct the cause and the physical sequence. Check who
pays and why, who carried what, how far, who saw it and what each speaker
wants today. If a promise needs a new rule, identify the gap separately.

## Voice

Ground serious dark fantasy in things a mercenary can see. Let the war show
in a levy, a borrowed coat or a price. Use dry humour sparingly.

1. Prefer common words. See the [Russian glossary](references/plain-russian.md).
2. Keep names like Тихая Гать and Каменный Брод. Explain unfamiliar roles in
   everyday speech, for example «глава города Онуфрий Сыч».
3. Name the sides in full. «Сборщик Житного герцогства» avoids confusion
   with a grain collector.
4. Keep any period word clear in context. One per scene is usually enough.
5. Use ordinary word order and an identifiable subject. Address the player
   as «вы» in the present tense. Leave the conclusion to the reader.
6. Have people speak from experience. «Раньше волки так близко к людям не
   подходили. А эти никуда не уходят».
7. End on a specific action or reaction. «Кондрат долго щупает мех и отдаёт
   деньги, не глядя на вас. — Шесть волков. А овец было две».
8. Show adult character through conduct. Avoid self-praise and childish
   bargains. Would a tired forty-year-old soldier actually say this?
9. Use common names for things that need no distinction, such as «церковь».
   Preserve established names. New faiths, powers, rulers, magic and major
   war events need owner authority.

## Check the draft

- Read the player sequence without designer notes. Check terms before
  acceptance, discoveries in order, refusal, rewards, endings and the next
  available action. Compare neighbouring offers for repeated situations.
- Run `python3 .agents/skills/warwrit-writer/scripts/check_text.py FILE` on
  quoted manuscript text. For chat drafts, pass the quoted lines on stdin
  with `/dev/stdin` as FILE. Include visible narration and terms. Check
  titles, controls and knowledge manually. The checker skips tables and cannot judge causality.
- Apply the [quality criteria and owner regressions](references/quality.md)
  to the requested scope. For an editorial pass use the
  [quest editor](../warwrit-quest-editor/SKILL.md). Keep self-review distinct
  from independent feedback.
- When maintaining content, mark new people as proposals. Record owner
  approval only when given. For recurring wording defects update the
  glossary and its matching test where reliable. Run
  `python3 .agents/skills/warwrit-writer/scripts/test_check_text.py` after
  checker or glossary changes. Preserve approved samples.
