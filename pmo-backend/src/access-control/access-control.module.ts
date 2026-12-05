import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { PageModule } from '../database/entities/page-module.entity';
import { Permission } from '../database/entities/permission.entity';
import { SystemModule } from '../database/entities/system-module.entity';
import { UserModuleAssignment } from '../database/entities/user-module-assignment.entity';
import { UserPageAssignment } from '../database/entities/user-page-assignments.entity';
import { PageModuleController } from './controller/page-module.controller';
import { PermissionController } from './controller/permission.controller';
import { SystemModuleController } from './controller/system-module.controller';
import { UserModuleAssignmentController } from './controller/user-module-assignment.controller';
import { UserPageAssignmentController } from './controller/user-page-assignment.controller';
import { PageModuleService } from './services/page-module.service';
import { PermissionService } from './services/permission.service';
import { SystemModuleService } from './services/system-module.service';
import { UserModuleAssignmentService } from './services/user-module-assignment.service';
import { UserPageAssignmentService } from './services/user-page-assignment.service';

@Module({
  imports: [
    MikroOrmModule.forFeature([
      SystemModule,
      PageModule,
      UserModuleAssignment,
      UserPageAssignment,
      Permission,
    ]),
  ],
  controllers: [
    SystemModuleController,
    PageModuleController,
    UserModuleAssignmentController,
    UserPageAssignmentController,
    PermissionController,
  ],
  providers: [
    SystemModuleService,
    PageModuleService,
    UserModuleAssignmentService,
    UserPageAssignmentService,
    PermissionService,
  ],
  exports: [
    SystemModuleService,
    PageModuleService,
    UserModuleAssignmentService,
    UserPageAssignmentService,
    PermissionService,
  ],
})
export class AccessControlModule {}
