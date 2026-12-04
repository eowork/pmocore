import { ModuleType } from '../enums';

/**
 * Bridge between the legacy user_module_assignments.module column (ModuleType) and the
 * system_modules table, which replaces it.
 *
 * New code assigns modules by system_module. The legacy column is still read by the existing
 * access checks (UserModuleAssignmentRepository.hasModuleAccess, login's module_assignments),
 * so while those exist it is kept in step for the three modules that have a ModuleType;
 * every other module leaves it null. ModuleType.ALL is a wildcard with no single module.
 */
const SYSTEM_MODULE_CODE_BY_LEGACY: Readonly<
  Record<Exclude<ModuleType, ModuleType.ALL>, string>
> = {
  [ModuleType.CONSTRUCTION]: 'construction',
  [ModuleType.REPAIR]: 'repair',
  [ModuleType.OPERATIONS]: 'operations',
};

/** The system_modules.code a legacy ModuleType maps to; null for ALL. */
export function systemModuleCodeForLegacy(module: ModuleType): string | null {
  return module === ModuleType.ALL
    ? null
    : SYSTEM_MODULE_CODE_BY_LEGACY[module];
}

/** The legacy ModuleType for a system_modules.code, or null if it has none. */
export function legacyModuleForSystemCode(code: string): ModuleType | null {
  const entry = Object.entries(SYSTEM_MODULE_CODE_BY_LEGACY).find(
    ([, c]) => c === code,
  );
  return entry ? (entry[0] as ModuleType) : null;
}
