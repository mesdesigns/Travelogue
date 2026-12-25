<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import PartnerCard from '@/components/settings/PartnerCard.vue'
import InviteLinkCard from '@/components/settings/InviteLinkCard.vue'
import { backend } from '@/services/backend'
import type { Partner } from '@/services/backend'
import { useToastStore } from '@/stores/toast'

// Figma: travel-partner-invite (partner-card Waiting + invite-link-card with "Copy link").
const { t } = useI18n()
const router = useRouter()
const toast = useToastStore()
const partner = ref<Partner | null>(null)
const link = ref<string | null>(null)
const busy = ref(false)
const canShare = computed(() => typeof navigator.share === 'function')

onMounted(async () => {
  partner.value = await backend.getPartner()
  if (partner.value?.status === 'joined') router.replace('/settings/partner')
})

/** Clipboard API where available (secure contexts), otherwise a temporary textarea and execCommand. */
async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch { /* fall back */ }
  const ta = document.createElement('textarea')
  ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'
  document.body.appendChild(ta); ta.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch { ok = false }
  ta.remove()
  return ok
}

async function onCopy() {
  if (busy.value) return
  if (!link.value) {
    busy.value = true
    try {
      link.value = (await backend.createInvite()).link
      partner.value = { name: '', status: 'waiting' }
    } catch { toast.show(t('settings.partner.inviteFailed'), { duration: 6000 }) } finally { busy.value = false }
    return
  }
  toast.show((await copyText(link.value)) ? t('settings.partner.copied') : t('settings.partner.copyFailed'), { duration: 5000 })
}
async function onShare() {
  if (!link.value) return
  try { await navigator.share({ url: link.value, title: t('settings.partner.inviteTitle') }) } catch { /* canceled */ }
}
</script>

<template>
  <SettingsPage :title="t('settings.partner.title')" back-to="/settings">
    <PartnerCard :state="partner?.status === 'waiting' ? 'waiting' : 'none'" />
<p class="text-sm text-muted" data-testid="partner-share-hint">{{ t('settings.partner.shareHint') }}</p>
    <InviteLinkCard :link="link" :busy="busy" :can-share="canShare" @copy="onCopy" @share="onShare" />
  </SettingsPage>
</template>
