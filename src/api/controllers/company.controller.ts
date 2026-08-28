import { Request, Response, NextFunction } from 'express';
import { companyService } from '../../lib/services/companyService';

export class CompanyController {
  async getCompanies(req: Request, res: Response, next: NextFunction) {
    try {
      const { day, status, tier, search, weekId } = req.query;
      const companies = await companyService.getCompanies({
        day: day ? Number(day) : undefined,
        status: status as string,
        tier: tier ? Number(tier) : undefined,
        search: search as string,
        weekId: weekId as string,
      });

      return res.json({
        success: true,
        source: 'database',
        data: companies || [],
        count: companies ? companies.length : 0,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async getCompanyById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const company = await companyService.getCompanyById(id);
      if (company) {
        return res.json({ success: true, source: 'database', data: company });
      }

      return res.status(404).json({ success: false, message: 'Company not found in database' });
    } catch (error) {
      next(error);
    }
  }
}

export const companyController = new CompanyController();
