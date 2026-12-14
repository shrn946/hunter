-- AlterTable
ALTER TABLE `Demo` ADD COLUMN `buildError` TEXT NULL,
    ADD COLUMN `buildPrompt` TEXT NULL,
    ADD COLUMN `buildStatus` ENUM('NONE', 'QUEUED', 'BUILDING', 'DONE', 'FAILED') NOT NULL DEFAULT 'NONE',
    ADD COLUMN `published` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `siteDetails` TEXT NULL,
    ADD COLUMN `slug` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `DemoPage` (
    `demoId` VARCHAR(191) NOT NULL,
    `html` LONGTEXT NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`demoId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `Demo_slug_key` ON `Demo`(`slug`);

-- AddForeignKey
ALTER TABLE `DemoPage` ADD CONSTRAINT `DemoPage_demoId_fkey` FOREIGN KEY (`demoId`) REFERENCES `Demo`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

