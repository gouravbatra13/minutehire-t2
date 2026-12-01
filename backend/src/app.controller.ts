import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('Health')
@Controller('health')
export class AppController {
  @Get()
  @ApiOperation({ summary: 'Health check endpoint for deployment monitoring' })
  check() {
    return {
      status: 'ok',
      service: 'minutehire-task2-backend',
      timestamp: new Date().toISOString(),
    };
  }
}
