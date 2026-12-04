-- Additive: the teacher payout log, the gateway cash-out log, and the fee a gateway kept on each order.
ALTER TABLE "Order" ADD COLUMN "gatewayFee" INTEGER, ADD COLUMN "gatewayFeeSource" TEXT;

CREATE TABLE "PayoutTransfer" (
    "id" TEXT NOT NULL,
    "instructorId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "currency" "Currency" NOT NULL,
    "amount" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "statementId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PayoutTransfer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GatewayCashout" (
    "id" TEXT NOT NULL,
    "gateway" "Gateway" NOT NULL,
    "currency" "Currency" NOT NULL,
    "amount" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GatewayCashout_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PayoutTransfer_instructorId_courseId_idx" ON "PayoutTransfer"("instructorId", "courseId");
CREATE INDEX "PayoutTransfer_paidAt_idx" ON "PayoutTransfer"("paidAt");
CREATE INDEX "GatewayCashout_gateway_receivedAt_idx" ON "GatewayCashout"("gateway", "receivedAt");

ALTER TABLE "PayoutTransfer" ADD CONSTRAINT "PayoutTransfer_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
