import { useEffect, useState } from 'react'
import { rewardCampaignService, type RewardOffer } from '../../services/rewardCampaignService'
import type { CreditPack } from '../../services/creditService'

/** The running pack offers this student can still get; none when they cannot be loaded. */
export function usePackOffers(): RewardOffer[] {
  const [offers, setOffers] = useState<RewardOffer[]>([])
  useEffect(() => {
    let active = true
    rewardCampaignService
      .packOffers()
      .then((next) => {
        if (active) setOffers(next)
      })
      .catch(() => {
        // An offer is a bonus label only; the packs sell the same without it.
      })
    return () => {
      active = false
    }
  }, [])
  return offers
}

/** The extra Stars buying this pack earns under the offers, worked out as the server does. */
export function packBonus(pack: CreditPack, offers: RewardOffer[]): number {
  return offers
    .filter((offer) => offer.minOrderAmount === null || pack.price >= offer.minOrderAmount)
    .map((offer) => {
      const bonus =
        offer.calculation === 'PERCENT_OF_PACK'
          ? Math.floor((pack.credits * offer.amount) / 100)
          : offer.calculation === 'FIXED'
            ? offer.amount
            : 0
      // A campaign whose budget cannot pay the whole bonus pays none of it, so it is not promised.
      return offer.remainingBudget !== null && bonus > offer.remainingBudget ? 0 : bonus
    })
    .reduce((sum, bonus) => sum + bonus, 0)
}
