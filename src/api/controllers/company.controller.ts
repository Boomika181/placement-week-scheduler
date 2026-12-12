import { Request, Response, NextFunction } from 'express';
import { companyService } from '../../lib/services/companyService';
import { parsePaginationQuery } from '../../lib/validation/pagination';

export class CompanyController {
  async getCompanies(req: Request, res: Response, next: NextFunction) {
    try {
      const { day, status, tier, search, weekId, page, limit } = req.query;
      const pagination = parsePaginationQuery({ page, limit });
      const result = await companyService.getCompaniesPaginated({
        day: day ? Number(day) : undefined,
        status: status as string,
        tier: tier ? Number(tier) : undefined,
        search: search as string,
        weekId: weekId as string,
        pagination,
      });

      return res.json({
        success: true,
        source: 'database',
        data: result.data || [],
        count: result.data ? result.data.length : 0,
        total: result.total,
        pagination: result.pagination,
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
