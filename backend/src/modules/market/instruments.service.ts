import { CORE_INSTRUMENTS, type Instrument } from '@charting/shared';
import { oandaConfigured } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { oandaClient } from '../oanda/oanda.client.js';
import { mapOandaInstrument } from '../oanda/oanda.mapper.js';
import { getMockInstruments } from '../oanda/mock.provider.js';

const CACHE_TTL_MS = 10 * 60 * 1000;
const CORE_ORDER = new Map(CORE_INSTRUMENTS.map((inst, idx) => [inst.id, idx]));

class InstrumentsService {
  private cached: Instrument[] | null = null;
  private cachedAt = 0;

  public async getAvailableInstruments(): Promise<{
    instruments: Instrument[];
    fetchedAt: number;
  }> {
    const now = Date.now();
    if (this.cached && now - this.cachedAt < CACHE_TTL_MS) {
      return { instruments: this.cached, fetchedAt: this.cachedAt };
    }

    if (!oandaConfigured) {
      const mock = getMockInstruments();
      this.cached = mock;
      this.cachedAt = now;
      return { instruments: mock, fetchedAt: now };
    }

    const rawInstruments = await oandaClient.getAccountInstruments();
    const mapped = rawInstruments
      .map(mapOandaInstrument)
      .sort((a, b) => {
        const idxA = CORE_ORDER.get(a.id);
        const idxB = CORE_ORDER.get(b.id);
        if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
        if (idxA !== undefined) return -1;
        if (idxB !== undefined) return 1;
        return a.displayName.localeCompare(b.displayName);
      });

    this.cached = mapped;
    this.cachedAt = now;
    logger.info({ count: mapped.length }, 'Loaded available OANDA instruments');

    return { instruments: mapped, fetchedAt: now };
  }
}

export const instrumentsService = new InstrumentsService();