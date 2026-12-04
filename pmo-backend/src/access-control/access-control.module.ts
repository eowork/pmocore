import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { SystemModule } from '../database/entities/system-module.entity';
import { SystemModuleController } from './controller/system-module.controller';
import { SystemModuleService } from './services/system-module.service';

@Module({
  imports: [MikroOrmModule.forFeature([SystemModule])],
  controllers: [SystemModuleController],
  providers: [SystemModuleService],
  exports: [SystemModuleService],
})
export class AccessControlModule {}
