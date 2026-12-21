<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { PhUserMinus } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import PartnerCard from '@/components/settings/PartnerCard.vue'
import HoldToConfirmButton from '@/components/ui/HoldToConfirmButton.vue'
import { backend } from '@/services/backend'
import type { Partner } from '@/services/backend'
import { useToastStore } from '@/stores/toast'
import { useSettingsStore } from '@/stores/settings'
import { useTripsStore } from '@/stores/trips'

// Figma: travel-partner (joined). Without a joined partner this screen hands over to the invite screen.
const { t } = useI18n()
const router = useRouter()
const toast = useToastStore()
const settings = useSettingsStore()
const trips = useTripsStore()
const partner = ref<Partner | null>(null)
const ready = ref(false)

onMounted(async () => {
  partner.value = await backend.getPartner()
  if (partner.value?.status !== 'joined') { router.replace('/settings/partner/invite'); return }
  settings.state.partner = { name: partner.value.name, avatar: partner.value.avatar ?? null }
  ready.value = true
})

async function unlink() {
  try { await backend.removePartner() } catch { toast.show(t('settings.partner.unlinkFailed'), { duration: 6000 }); return }
  settings.state.partner = null
  for (const tr of [...trips.sharedTrips]) trips.unshareLocal(tr.id) // trips stay on this device, no longer shared
  trips.sharedDeletes.splice(0)
  toast.show(t('settings.partner.unlinked'))
  router.replace('/settings/partner/invite')
}
</script>

<template>
  <SettingsPage :title="t('settings.partner.title')" back-to="/settings">
    <template v-if="ready && partner">
      <PartnerCard state="joined" :name="partner.name" :avatar="partner.avatar" />
      <p class="text-sm text-muted" data-testid="partner-share-hint">{{ t('settings.partner.shareHint') }}</p>
      <HoldToConfirmButton tone="danger" :label="t('settings.partner.unlink')" :hint="t('settings.partner.unlinkNote')" @confirm="unlink">
        <template #icon><PhUserMinus :size="24" /></template>
      </HoldToConfirmButton>
    </template>
  </SettingsPage>
</template>
