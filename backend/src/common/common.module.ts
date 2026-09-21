import { Module } from '@nestjs/common';
import { ResponseInterceptor } from './interceptors/response.interceptor';

@Module({
  providers: [ResponseInterceptor],
  exports: [ResponseInterceptor],
})
export class CommonModule {}
