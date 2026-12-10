// Telemetry removed — countEvent is a no-op in XtoGIF.
import type { DomainEventHandler } from '#domain/eventPublisher'

export const countEvent =
  (_metricName?: string): DomainEventHandler<IDomainEvent> =>
  () =>
    undefined
