// Telemetry removed — XtoGIF fork does not report user identity to any service.
import type { DomainEventHandler } from '#domain/eventPublisher'
import type { IClientRepository } from '#domain/repositories/client'

export const setMonitorUser =
  (_clientRepo: IClientRepository): DomainEventHandler<IDomainEvent> =>
  async () =>
    undefined
