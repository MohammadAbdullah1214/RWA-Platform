'use client'

import { useRouter } from 'next/navigation'
import { motion } from 'motion/react'
import { Building2, TrendingUp, Shield, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { RWAAsset } from '@/types/rwa'

interface AssetCardProps {
  asset: RWAAsset
  className?: string
}

export function AssetCard({ asset, className }: AssetCardProps) {
  const router = useRouter()
  const statusColors = {
    compliant: 'bg-green-500/10 text-green-700 dark:text-green-400',
    pending: 'bg-yellow-500/10 text-yellow-700 dark:text-yellow-400',
    'non-compliant': 'bg-red-500/10 text-red-700 dark:text-red-400',
    'under-review': 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  }

  const typeIcons = {
    'real-estate': Building2,
    'commodity': TrendingUp,
    'equity': Users,
    'debt': Shield,
    'art': Building2,
    'intellectual-property': Building2,
  } as const

  const Icon = typeIcons[asset.assetType] || Building2

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ y: -5 }}
      transition={{ duration: 0.2 }}
    >
      <Card className={cn("overflow-hidden group", className)}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-3">
              <motion.div
                whileHover={{ rotate: 10 }}
                className="p-2 rounded-lg bg-primary/10"
              >
                <Icon className="h-5 w-5 text-primary" />
              </motion.div>
              <div>
                <h3 className="font-semibold text-lg">{asset.name}</h3>
                <p className="text-sm text-muted-foreground">{asset.location}</p>
              </div>
            </div>
            <Badge className={statusColors[asset.complianceStatus]}>
              {asset.complianceStatus}
            </Badge>
          </div>
        </CardHeader>

        <CardContent>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Stat label="Value" value={`$${asset.underlyingValue.toLocaleString()}`} />
              <Stat label="Symbol" value={asset.symbol} />
            </div>

            {/* Token Contract Badge */}
            <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
              <Shield className="h-4 w-4 text-primary" />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-muted-foreground">Token Contract</p>
                <p className="font-mono text-xs truncate" title={asset.tokenContractAddress}>
                  {asset.tokenContractAddress.slice(0, 12)}...{asset.tokenContractAddress.slice(-8)}
                </p>
              </div>
            </div>

            {/* Progress bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Tokenization Progress</span>
                <span className="font-medium">
                  {asset.tokenizedAmount.toLocaleString()} / {asset.totalSupply.toLocaleString()}
                </span>
              </div>
              <div className="h-2 rounded-full bg-secondary overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${(asset.tokenizedAmount / asset.totalSupply) * 100}%` }}
                  transition={{ duration: 1, delay: 0.2 }}
                  className="h-full bg-gradient-to-r from-primary to-primary/70"
                />
              </div>
            </div>
          </div>
        </CardContent>

        <CardFooter className="border-t pt-4">
          <div className="flex w-full gap-2">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => router.push(`/assets/${asset.id}`)}
              className="flex-1 py-2 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              View Details
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => router.push(`/manage?asset=${asset.id}&symbol=${asset.symbol}`)}
              className="flex-1 py-2 px-4 rounded-md border border-input text-sm font-medium hover:bg-accent transition-colors"
            >
              Trade
            </motion.button>
          </div>
        </CardFooter>

        {/* Hover effect overlay */}
        <motion.div
          className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 pointer-events-none"
          initial={false}
          transition={{ duration: 0.3 }}
        />
      </Card>
    </motion.div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-semibold">{value}</p>
    </div>
  )
}