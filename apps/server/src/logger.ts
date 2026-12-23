import { LogController, type FastifyReply, type FastifyRequest } from 'fastify';
import pino, { type DestinationStream, type Logger } from 'pino';

/** Names the route without its parameters. Addresses and query strings stay out of the log. */
function requestSummary(request: FastifyRequest) {
  return { method: request.method, route: request.routeOptions?.url ?? null };
}

/**
 * An open game page reads the server every second. Logging each quick, successful read
 * would push tester feedback out of the rotated container log within hours.
 */
export class RequestLogController extends LogController {
  override incomingRequest(): void {}

  override requestCompleted(
    error: Error | null | undefined,
    request: FastifyRequest,
    reply: FastifyReply,
  ): void {
    const responseTime = Math.round(reply.elapsedTime);
    if (error) {
      request.log.error({ req: request, res: reply, err: error, responseTime }, 'request errored');
    } else if (request.method !== 'GET' || reply.statusCode >= 400 || responseTime >= 1000) {
      request.log.info({ req: request, res: reply, responseTime }, 'request completed');
    }
  }
}

export function createLogger(destination?: DestinationStream): Logger {
  const options = {
    base: {
      service: 'warwrit-server',
    },
    level: process.env['LOG_LEVEL'] ?? 'info',
    serializers: { req: requestSummary },
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'req.url',
        'authorization',
        'cookie',
        'password',
        'token',
      ],
      censor: '[REDACTED]',
    },
  };

  return destination === undefined ? pino(options) : pino(options, destination);
}
