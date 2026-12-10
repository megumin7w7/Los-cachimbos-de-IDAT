import { reporteService } from '../services/reporteService.js';

export const reporteController = {
  async resumen(_req, res) {
    const datos = await reporteService.resumen();
    res.json({ datos });
  },

  async vencidos(_req, res) {
    const datos = await reporteService.vencidos();
    res.json({ datos });
  },
};
