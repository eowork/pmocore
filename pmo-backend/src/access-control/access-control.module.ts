import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { PageModule } from '../database/entities/page-module.entity';
import { SystemModule } from '../database/entities/system-module.entity';
import { PageModuleController } from './controller/page-module.controller';
import { SystemModuleController } from './controller/system-module.controller';
import { PageModuleService } from './services/page-module.service';
import { SystemModuleService } from './services/system-module.service';

@Module({
  imports: [MikroOrmModule.forFeature([SystemModule, PageModule])],
  controllers: [SystemModuleController, PageModuleController],
  providers: [SystemModuleService, PageModuleService],
  exports: [SystemModuleService, PageModuleService],
})
export class AccessControlModule {}
