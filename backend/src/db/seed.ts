import bcrypt from 'bcryptjs'
import { ALL_PERMISSIONS } from '@seo/shared'
import * as languageRepo from '../repositories/language.repository.js'
import * as userRoleRepo from '../repositories/user-role.repository.js'
import * as userRepo from '../repositories/user.repository.js'

const ADMIN_PERMISSIONS = [...ALL_PERMISSIONS, 'other.admin']

async function seedLanguages() {
  const total = await languageRepo.countLanguages()
  if (total > 0) return

  await languageRepo.createLanguage({
    name: 'Русский',
    code: 'ru',
    priority: 10,
    main: true,
    active: true,
  })
  await languageRepo.createLanguage({
    name: 'English',
    code: 'en',
    priority: 5,
    main: false,
    active: true,
  })
  console.log('Seeded languages: ru (main), en')
}

export async function seedDefaultAdmin() {
  await seedLanguages()

  let adminRole = await userRoleRepo.findUserRoleByName('Admin')
  if (!adminRole) {
    adminRole = await userRoleRepo.createUserRole({
      name: 'Admin',
      permissions: ADMIN_PERMISSIONS,
      active: true,
    })
    console.log('Seeded Admin role')
  }
  else {
    const missing = ADMIN_PERMISSIONS.filter(p => !adminRole!.permissions.includes(p))
    if (missing.length > 0) {
      adminRole = (await userRoleRepo.updateUserRole(adminRole.id, {
        permissions: [...new Set([...adminRole.permissions, ...ADMIN_PERMISSIONS])],
        updatedAt: new Date(),
      }))!
    }
  }

  const total = await userRepo.countUsers()
  if (total > 0) {
    const existing = await userRepo.findUserByLogin('admin')
    if (existing && existing.roleId !== adminRole.id) {
      await userRepo.updateUser(existing.id, { roleId: adminRole.id, updatedAt: new Date() })
    }
    return
  }

  const passwordHash = await bcrypt.hash('admin', 10)
  await userRepo.createUser({
    login: 'admin',
    name: 'Admin',
    passwordHash,
    roleId: adminRole.id,
    active: true,
  })
  console.log('Seeded default user: admin / admin')
}
