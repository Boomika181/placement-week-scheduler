import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
  console.error('[API Error]:', err);

  let statusCode = (err as any).statusCode || 500;
  let response: any = {
    success: false,
    error: err.message || 'Internal Server Error',
    timestamp: new Date().toISOString(),
  };

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    console.error(`[Prisma Error] Code: ${err.code}`, err.meta);
    response.prismaCode = err.code;
    response.prismaMeta = err.meta;
    
    // Handle specific codes
    if (err.code === 'P2002') {
      statusCode = 409;
      response.error = 'Unique constraint violation';
    } else if (err.code === 'P2025') {
      statusCode = 404;
      response.error = 'Record not found';
    } else if (err.code === 'P2034') {
      statusCode = 409;
      response.error = 'Transaction failed due to a write conflict or deadlock. Please retry.';
    }
  }

  res.status(statusCode).json(response);
}
