/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { Client, ClientUUID } from '#domain/entities/client'
import type { IClientRepository } from '#domain/repositories/client'
import { UsageStatistics } from '#domain/valueObjects/usageStatistics'
import type { IStorageProxy } from '#libs/storageProxy'
import type { ClientInfo, V4Statistics } from '#schema'
import { toSuccessResult } from '#utils/result'

const UNKNOWN = 'unknown'

const emptyClientInfo: ClientInfo = {
  csrfToken: UNKNOWN,
  syncedAt: 0,
  uninstallCode: UNKNOWN,
  uuid: UNKNOWN,
}

const defaultStats: V4Statistics = {
  downloadCount: 0,
  trafficUsage: 0,
}

type LocalClientStorage = ClientInfo & V4Statistics

const makeUuid = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`

/**
 * Local-only client identity. XtoGIF never creates or syncs a remote client.
 */
export class LocalClientRepository implements IClientRepository {
  constructor(readonly storageProxy: IStorageProxy<LocalClientStorage>) {}

  async get(): AsyncResult<Client> {
    const item = await this.storageProxy.getItemByDefaults({
      ...emptyClientInfo,
      ...defaultStats,
    })

    const client = new Client(new ClientUUID(item.uuid ?? makeUuid()), {
      syncToken: item.csrfToken,
      syncedAt: item.syncedAt,
      uninstallCode: item.uninstallCode,
      usageStatistics: new UsageStatistics({
        downloadCount: item.downloadCount,
        trafficUsage: item.trafficUsage,
      }),
    })

    if (item.uuid === UNKNOWN) await this.save(client)
    return toSuccessResult(client)
  }

  async sync(_client: Client): Promise<UnsafeTask> {
    return undefined
  }

  private async save(client: Client): Promise<void> {
    await this.storageProxy.setItem(
      client.mapBy((id, props) => ({
        csrfToken: props.syncToken,
        syncedAt: props.syncedAt,
        uninstallCode: props.uninstallCode,
        uuid: id.value,
        ...props.usageStatistics.mapBy(props => props),
      }))
    )
  }
}
