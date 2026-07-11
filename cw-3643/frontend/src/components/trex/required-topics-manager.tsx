/**
 * Required Topics Manager Component
 * Allows admins to view and update which claim topics are required for investor verification
 * Integrates with Claim Topics Registry (CTR) contract
 */

'use client';

import { useState, useEffect } from 'react';
import { useWallet } from '@/hooks/use-wallet';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Shield, Save, RefreshCw, Loader2, AlertCircle, CheckCircle, Info } from 'lucide-react';
import { toast } from 'sonner';

// Topic definitions - matches investor-claims-manager.tsx for consistency
const CLAIM_TOPICS = [
  { id: 1, name: 'KYC', description: 'Know Your Customer verification' },
  { id: 2, name: 'AML', description: 'Anti-Money Laundering check' },
  { id: 3, name: 'Accredited Investor', description: 'SEC accredited investor status' },
  { id: 4, name: 'Qualified Purchaser', description: 'Qualified purchaser status' },
  { id: 5, name: 'Institutional', description: 'Institutional investor' },
  { id: 6, name: 'Retail', description: 'Retail investor' },
  { id: 7, name: 'Sanctions Check', description: 'Sanctions screening passed' },
  { id: 8, name: 'Tax Status', description: 'Tax documentation verified' },
  { id: 9, name: 'Credit Check', description: 'Credit verification' },
  { id: 10, name: 'Custom', description: 'Custom claim type' },
];

interface RequiredTopicsManagerProps {
  onUpdate?: () => void;
}

export function RequiredTopicsManager({ onUpdate }: RequiredTopicsManagerProps) {
  const { trexClient } = useWallet();
  const [requiredTopics, setRequiredTopics] = useState<number[]>([]);
  const [selectedTopics, setSelectedTopics] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // Load current required topics from contract
  const loadRequiredTopics = async () => {
    if (!trexClient) return;

    setLoading(true);
    try {
      const response = await trexClient.getRequiredTopics();
      const topics = response.topics || [];
      setRequiredTopics(topics);
      setSelectedTopics(topics);
      setHasChanges(false);
    } catch (error: any) {
      console.error('Failed to load required topics:', error);
      toast.error('Failed to load required topics', {
        description: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequiredTopics();
  }, [trexClient]);

  // Check if selection differs from contract state
  useEffect(() => {
    const changed = 
      selectedTopics.length !== requiredTopics.length ||
      selectedTopics.some((t) => !requiredTopics.includes(t)) ||
      requiredTopics.some((t) => !selectedTopics.includes(t));
    setHasChanges(changed);
  }, [selectedTopics, requiredTopics]);

  // Toggle topic selection
  const handleToggleTopic = (topicId: number) => {
    setSelectedTopics((prev) =>
      prev.includes(topicId)
        ? prev.filter((t) => t !== topicId)
        : [...prev, topicId].sort((a, b) => a - b)
    );
  };

  // Save changes to contract
  const handleSave = async () => {
    if (!trexClient) {
      toast.error('Please connect your wallet first');
      return;
    }

    if (selectedTopics.length === 0) {
      toast.error('At least one topic must be required', {
        description: 'Select topics that investors must have to be verified',
      });
      return;
    }

    setSaving(true);
    const loadingToast = toast.loading('Updating required topics...');

    try {
      const txHash = await trexClient.setRequiredTopics(selectedTopics);

      toast.success('Required topics updated!', {
        id: loadingToast,
        description: `Topics: ${selectedTopics.join(', ')} - TX: ${txHash.slice(0, 16)}...`,
      });

      // Reload to confirm
      await loadRequiredTopics();
      onUpdate?.();
    } catch (error: any) {
      console.error('Save failed:', error);
      
      if (error.message?.includes('Unauthorized')) {
        toast.error('Authorization Failed', {
          id: loadingToast,
          description: 'Only the CTR contract owner can update required topics',
        });
      } else {
        toast.error('Failed to update required topics', {
          id: loadingToast,
          description: error.message,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  // Reset to contract state
  const handleReset = () => {
    setSelectedTopics(requiredTopics);
    toast.info('Changes discarded');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Required Topics Configuration
        </CardTitle>
        <CardDescription>
          Set which claim topics investors MUST have to be verified and trade tokens
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Info Alert */}
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>How Required Topics Work</AlertTitle>
          <AlertDescription className="text-xs space-y-1">
            <p>• When Identity Registry checks if an investor is verified, it queries this contract</p>
            <p>• Investors must have ALL selected topics in their OnchainID (from trusted issuers)</p>
            <p>• Changes take effect immediately for all future verifications</p>
            <p>• Typically: Topics 1 (KYC) and 2 (AML) are required at minimum</p>
          </AlertDescription>
        </Alert>

        {/* Current Status */}
        {!loading && (
          <div className="space-y-2">
            <Label className="text-sm font-semibold">Current Required Topics (On-Chain)</Label>
            <div className="flex flex-wrap gap-2">
              {requiredTopics.length > 0 ? (
                requiredTopics.map((topicId) => {
                  const topic = CLAIM_TOPICS.find((t) => t.id === topicId);
                  return (
                    <Badge key={topicId} variant="default" className="bg-green-600">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      {topic?.name || `Topic ${topicId}`} ({topicId})
                    </Badge>
                  );
                })
              ) : (
                <Badge variant="secondary">No topics required</Badge>
              )}
            </div>
          </div>
        )}

        {/* Topic Selection */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-semibold">
              Select Required Topics {hasChanges && <span className="text-yellow-500">(Modified)</span>}
            </Label>
            {hasChanges && (
              <Button variant="ghost" size="sm" onClick={handleReset}>
                Reset
              </Button>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">Loading...</span>
            </div>
          ) : (
            <div className="space-y-2 border rounded-lg p-4">
              {CLAIM_TOPICS.map((topic) => {
                const isSelected = selectedTopics.includes(topic.id);
                const isCurrentlyRequired = requiredTopics.includes(topic.id);

                return (
                  <div
                    key={topic.id}
                    className={`flex items-start space-x-3 p-3 rounded-lg border transition-colors ${
                      isSelected ? 'bg-primary/5 border-primary' : 'hover:bg-muted/50'
                    }`}
                  >
                    <Checkbox
                      id={`topic-${topic.id}`}
                      checked={isSelected}
                      onCheckedChange={() => handleToggleTopic(topic.id)}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <label
                        htmlFor={`topic-${topic.id}`}
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <span className="font-medium">
                          {topic.name} (Topic {topic.id})
                        </span>
                        {isCurrentlyRequired && (
                          <Badge variant="outline" className="text-[10px]">
                            Currently Required
                          </Badge>
                        )}
                      </label>
                      <p className="text-xs text-muted-foreground mt-1">{topic.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Warning for Changes */}
        {hasChanges && (
          <Alert variant="default" className="border-yellow-500">
            <AlertCircle className="h-4 w-4 text-yellow-500" />
            <AlertTitle className="text-yellow-500">Unsaved Changes</AlertTitle>
            <AlertDescription className="text-xs">
              You have modified the required topics. Click "Save Changes" to update the contract.
            </AlertDescription>
          </Alert>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2">
          <Button
            onClick={handleSave}
            disabled={!hasChanges || saving || loading}
            className="flex-1"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </>
            )}
          </Button>
          <Button
            variant="outline"
            onClick={loadRequiredTopics}
            disabled={loading || saving}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        {/* Summary */}
        <div className="pt-4 border-t text-sm text-muted-foreground">
          <p className="flex items-center justify-between">
            <span>Selected Topics:</span>
            <span className="font-medium">
              {selectedTopics.length} topic{selectedTopics.length !== 1 ? 's' : ''}
            </span>
          </p>
          <p className="text-xs mt-1">
            Investors will need{' '}
            <span className="font-medium text-foreground">
              {selectedTopics.length === 0
                ? 'no topics'
                : selectedTopics.length === 1
                ? 'this topic'
                : `all ${selectedTopics.length} topics`}
            </span>{' '}
            to be verified
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function Label({ children, className = '', ...props }: any) {
  return (
    <label className={`text-sm font-medium leading-none ${className}`} {...props}>
      {children}
    </label>
  );
}
