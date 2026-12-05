-- In-app purchases in the store apps (RevenueCat): Apple App Store and Google Play as gateways. Additive only.
ALTER TYPE "Gateway" ADD VALUE IF NOT EXISTS 'APPLE';
ALTER TYPE "Gateway" ADD VALUE IF NOT EXISTS 'GOOGLE';
