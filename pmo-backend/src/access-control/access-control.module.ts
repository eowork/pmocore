import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { PageModule } from '../database/entities/page-module.entity';
import { SystemModule } from '../database/entities/system-module.entity';
import { UserModuleAssignment } from '../database/entities/user-module-assignment.entity';
import { PageModuleController } from './controller/page-module.controller';
import { SystemModuleController } from './controller/system-module.controller';
import { UserModuleAssignmentController } from './controller/user-module-assignment.controller';
import { PageModuleService } from './services/page-module.service';
import { SystemModuleService } from './services/system-module.service';
import { UserModuleAssignmentService } from './services/user-module-assignment.service';

@Module({
  imports: [
    MikroOrmModule.forFeature([SystemModule, PageModule, UserModuleAssignment]),
  ],
  controllers: [
    SystemModuleController,
    PageModuleController,
    UserModuleAssignmentController,
  ],
  providers: [
    SystemModuleService,
    PageModuleService,
    UserModuleAssignmentService,
  ],
  exports: [
    SystemModuleService,
    PageModuleService,
    UserModuleAssignmentService,
  ],
})
export class AccessControlModule {}
