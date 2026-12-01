import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import * as mysql from 'mysql2/promise';
import { AppDataSource } from './data-source';
import { User } from '../users/entities/user.entity';
import { Role } from '../roles/role.enum';

async function ensureDatabaseExists() {
  const host = process.env.DATABASE_HOST || '127.0.0.1';
  const port = parseInt(process.env.DATABASE_PORT || '3306', 10);
  const user = process.env.DATABASE_USERNAME || 'root';
  const password = process.env.DATABASE_PASSWORD || '';
  const dbName = process.env.DATABASE_NAME || 'minutehire_task2';

  const connection = await mysql.createConnection({ host, port, user, password });
  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  await connection.end();
}

async function seed() {
  await ensureDatabaseExists();
  await AppDataSource.initialize();
  await AppDataSource.runMigrations();

  const userRepo = AppDataSource.getRepository(User);

  const seedAccounts = [
    {
      name: 'System Admin',
      email: 'admin@minutehire.com',
      passwordPlain: 'Admin@123',
      role: Role.ADMIN,
    },
    {
      name: 'Prof. Sarah Jenkins',
      email: 'teacher@minutehire.com',
      passwordPlain: 'Teacher@123',
      role: Role.TEACHER,
    },
    {
      name: 'Alex Rivera',
      email: 'student@minutehire.com',
      passwordPlain: 'Student@123',
      role: Role.STUDENT,
    },
  ];

  for (const account of seedAccounts) {
    const existing = await userRepo.findOne({
      where: { email: account.email },
    });

    if (existing) {
      console.log(`Seed user already exists: ${account.email} (${account.role})`);
      continue;
    }

    const passwordHash = await bcrypt.hash(account.passwordPlain, 10);
    const user = userRepo.create({
      name: account.name,
      email: account.email,
      password: passwordHash,
      role: account.role,
      isActive: true,
    });
    await userRepo.save(user);
    console.log(`Created seed user: ${account.email} (${account.role})`);
  }

  await AppDataSource.destroy();
  console.log('Database seeding completed successfully.');
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
