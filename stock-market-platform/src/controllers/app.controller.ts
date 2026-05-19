import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get()
  getApiInfo() {
    return {
      name: 'Stock Market Platform API',
      status: 'ok',
      version: '1.0.0',
    };
  }
}
