-- CreateTable
CREATE TABLE `SiteAnalysis` (
    `id` VARCHAR(191) NOT NULL,
    `websiteUrl` VARCHAR(500) NOT NULL,
    `host` VARCHAR(190) NOT NULL,
    `source` ENUM('SINGLE', 'BATCH') NOT NULL DEFAULT 'SINGLE',
    `batchId` VARCHAR(64) NULL,
    `status` ENUM('QUEUED', 'RUNNING', 'DONE', 'FAILED') NOT NULL DEFAULT 'QUEUED',
    `step` VARCHAR(190) NULL,
    `withAi` BOOLEAN NOT NULL DEFAULT true,
    `clientId` VARCHAR(191) NULL,
    `businessName` VARCHAR(190) NULL,
    `emails` JSON NULL,
    `phones` JSON NULL,
    `socialLinks` JSON NULL,
    `contactPages` JSON NULL,
    `techStack` JSON NULL,
    `design` JSON NULL,
    `performance` JSON NULL,
    `seo` JSON NULL,
    `opportunities` JSON NULL,
    `summary` TEXT NULL,
    `usedTinyfish` BOOLEAN NOT NULL DEFAULT false,
    `appliedToLead` VARCHAR(190) NULL,
    `error` TEXT NULL,
    `startedAt` DATETIME(3) NULL,
    `finishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `SiteAnalysis_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `SiteAnalysis_batchId_idx`(`batchId`),
    INDEX `SiteAnalysis_clientId_idx`(`clientId`),
    INDEX `SiteAnalysis_host_idx`(`host`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `SiteAnalysis` ADD CONSTRAINT `SiteAnalysis_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `Client`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
