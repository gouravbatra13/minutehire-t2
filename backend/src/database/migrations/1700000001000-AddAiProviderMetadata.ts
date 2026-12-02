import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAiProviderMetadata1700000001000 implements MigrationInterface {
  name = 'AddAiProviderMetadata1700000001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('messages', 'provider'))) {
      await queryRunner.query(
        `ALTER TABLE \`messages\` ADD COLUMN \`provider\` varchar(40) NULL`,
      );
    }
    if (!(await queryRunner.hasColumn('messages', 'model'))) {
      await queryRunner.query(
        `ALTER TABLE \`messages\` ADD COLUMN \`model\` varchar(120) NULL`,
      );
    }

    if (!(await queryRunner.hasColumn('activity_logs', 'provider'))) {
      await queryRunner.query(
        `ALTER TABLE \`activity_logs\` ADD COLUMN \`provider\` varchar(40) NULL`,
      );
    }
    if (!(await queryRunner.hasColumn('activity_logs', 'model'))) {
      await queryRunner.query(
        `ALTER TABLE \`activity_logs\` ADD COLUMN \`model\` varchar(120) NULL`,
      );
    }
    if (!(await queryRunner.hasColumn('activity_logs', 'latencyMs'))) {
      await queryRunner.query(
        `ALTER TABLE \`activity_logs\` ADD COLUMN \`latencyMs\` int NULL`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasColumn('activity_logs', 'latencyMs')) {
      await queryRunner.query(
        `ALTER TABLE \`activity_logs\` DROP COLUMN \`latencyMs\``,
      );
    }
    if (await queryRunner.hasColumn('activity_logs', 'model')) {
      await queryRunner.query(
        `ALTER TABLE \`activity_logs\` DROP COLUMN \`model\``,
      );
    }
    if (await queryRunner.hasColumn('activity_logs', 'provider')) {
      await queryRunner.query(
        `ALTER TABLE \`activity_logs\` DROP COLUMN \`provider\``,
      );
    }

    if (await queryRunner.hasColumn('messages', 'model')) {
      await queryRunner.query(
        `ALTER TABLE \`messages\` DROP COLUMN \`model\``,
      );
    }
    if (await queryRunner.hasColumn('messages', 'provider')) {
      await queryRunner.query(
        `ALTER TABLE \`messages\` DROP COLUMN \`provider\``,
      );
    }
  }
}
