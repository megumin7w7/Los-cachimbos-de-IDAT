import { importacionService } from '../services/importacionService.js';

export const importacionController = {
  async importar(req, res) {
    const resultado = await importacionService.importarCsv(req.body);
    res.status(200).json({ datos: resultado });
  },
};
