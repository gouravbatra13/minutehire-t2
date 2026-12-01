import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`users\` (
        \`id\` varchar(36) NOT NULL,
        \`name\` varchar(120) NOT NULL,
        \`email\` varchar(180) NOT NULL,
        \`password\` varchar(255) NOT NULL,
        \`role\` enum('ADMIN','TEACHER','STUDENT') NOT NULL DEFAULT 'STUDENT',
        \`isActive\` tinyint NOT NULL DEFAULT 1,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        UNIQUE INDEX \`IDX_users_email\` (\`email\`),
        INDEX \`IDX_users_role\` (\`role\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`refresh_tokens\` (
        \`id\` varchar(36) NOT NULL,
        \`userId\` varchar(36) NOT NULL,
        \`tokenHash\` varchar(255) NOT NULL,
        \`expiresAt\` datetime NOT NULL,
        \`revokedAt\` datetime NULL,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        INDEX \`IDX_refresh_tokens_userId\` (\`userId\`),
        INDEX \`IDX_refresh_tokens_expiresAt\` (\`expiresAt\`),
        PRIMARY KEY (\`id\`),
        CONSTRAINT \`FK_refresh_tokens_userId\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`conversations\` (
        \`id\` varchar(36) NOT NULL,
        \`userId\` varchar(36) NOT NULL,
        \`role\` enum('ADMIN','TEACHER','STUDENT') NOT NULL,
        \`title\` varchar(255) NOT NULL,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        INDEX \`IDX_conversations_userId\` (\`userId\`),
        INDEX \`IDX_conversations_role\` (\`role\`),
        PRIMARY KEY (\`id\`),
        CONSTRAINT \`FK_conversations_userId\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`messages\` (
        \`id\` varchar(36) NOT NULL,
        \`conversationId\` varchar(36) NOT NULL,
        \`sender\` enum('USER','AI') NOT NULL,
        \`content\` text NOT NULL,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        INDEX \`IDX_messages_conversationId\` (\`conversationId\`),
        PRIMARY KEY (\`id\`),
        CONSTRAINT \`FK_messages_conversationId\` FOREIGN KEY (\`conversationId\`) REFERENCES \`conversations\`(\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`activity_logs\` (
        \`id\` varchar(36) NOT NULL,
        \`userId\` varchar(36) NOT NULL,
        \`conversationId\` varchar(36) NULL,
        \`role\` enum('ADMIN','TEACHER','STUDENT') NOT NULL,
        \`userRequest\` text NOT NULL,
        \`aiResponse\` text NULL,
        \`status\` enum('SUCCESS','FAILED') NOT NULL DEFAULT 'SUCCESS',
        \`errorMessage\` text NULL,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        INDEX \`IDX_activity_logs_userId\` (\`userId\`),
        INDEX \`IDX_activity_logs_conversationId\` (\`conversationId\`),
        INDEX \`IDX_activity_logs_role\` (\`role\`),
        INDEX \`IDX_activity_logs_status\` (\`status\`),
        INDEX \`IDX_activity_logs_createdAt\` (\`createdAt\`),
        PRIMARY KEY (\`id\`),
        CONSTRAINT \`FK_activity_logs_userId\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`FK_activity_logs_conversationId\` FOREIGN KEY (\`conversationId\`) REFERENCES \`conversations\`(\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`activity_logs\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`messages\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`conversations\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`refresh_tokens\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`users\``);
  }
}
