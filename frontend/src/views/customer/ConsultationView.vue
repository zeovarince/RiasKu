<script setup>
import { computed, onMounted, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useStoreSettingsStore } from '@/stores/storeSettings'
import { useUiStore } from '@/stores/ui'
import { normalizeWhatsAppNumber } from '@/utils/whatsapp'

const storeSettings = useStoreSettingsStore()
const ui = useUiStore()

const form = ref({ name: '', contact: '', service: 'Konsultasi shade', date: '', notes: '' })
const submitted = ref(false)

const activeWhatsAppNumber = computed(() => {
  if (!storeSettings.hasActiveWhatsApp) return ''
  return normalizeWhatsAppNumber(storeSettings.settings.whatsapp_number)
})

const formattedIndonesianDate = computed(() => {
  if (!form.value.date) return ''
  const parsed = new Date(`${form.value.date}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return ''
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsed)
})

const consultationMessage = computed(() => {
  const lines = [
    `Halo ${storeSettings.settings.store_name || 'RiasKu'}, saya ingin mengajukan konsultasi.`,
    `Nama: ${form.value.name || '-'}`,
    `No. WhatsApp: ${form.value.contact || '-'}`,
    `Kebutuhan: ${form.value.service}`,
  ]
  if (form.value.date) lines.push(`Tanggal pilihan: ${formattedIndonesianDate.value || form.value.date}`)
  if (form.value.notes.trim()) lines.push(`Catatan: ${form.value.notes.trim()}`)
  return lines.join('\n')
})

const whatsappConsultUrl = computed(() => {
  if (!activeWhatsAppNumber.value) return ''
  return `https://wa.me/${activeWhatsAppNumber.value}?text=${encodeURIComponent(consultationMessage.value)}`
})

function openAiConsultation() {
  const prompt = [
    `Halo Asisten RiasKu, saya membutuhkan ${form.value.service}.`,
    form.value.date ? `Rencana tanggal acara: ${formattedIndonesianDate.value || form.value.date}.` : '',
    form.value.notes.trim() ? `Detail kebutuhan: ${form.value.notes.trim()}.` : '',
    'Mohon rekomendasikan produk atau persiapan rias yang sesuai.',
  ].filter(Boolean).join(' ')

  ui.openModal('ai', { initialPrompt: prompt })
}

function submit() {
  submitted.value = true
  if (whatsappConsultUrl.value) {
    window.open(whatsappConsultUrl.value, '_blank', 'noopener,noreferrer')
  }
}

onMounted(() => storeSettings.load())
</script>

<template>
  <section class="page-container inner-page narrow-page">
    <h1 class="page-title">Konsultasi RiasKu</h1>
    <p class="page-subtitle">
      Ceritakan kebutuhanmu. Tim RiasKu melalui WhatsApp resmi atau Asisten AI siap membantu memilih produk dan layanan rias yang paling sesuai.
    </p>

    <form class="surface-card consult-form" @submit.prevent="submit">
      <div class="consult-field">
        <label for="consult-name">Nama Lengkap</label>
        <input id="consult-name" v-model.trim="form.name" class="form-control" autocomplete="name" placeholder="Contoh: Nadia Safitri" required />
      </div>

      <div class="consult-field">
        <label for="consult-phone">Nomor WhatsApp</label>
        <input id="consult-phone" v-model.trim="form.contact" class="form-control" type="tel" inputmode="tel" autocomplete="tel" placeholder="0812xxxxxxxx" required />
      </div>

      <div class="consult-field">
        <label for="consult-service">Kebutuhan Layanan</label>
        <select id="consult-service" v-model="form.service" class="form-control">
          <option>Konsultasi shade</option>
          <option>Rias wisuda</option>
          <option>Rias lamaran</option>
          <option>Rias pernikahan</option>
        </select>
      </div>

      <div class="consult-field">
        <label for="consult-date">Tanggal Acara (opsional)</label>
        <input id="consult-date" v-model="form.date" class="form-control" type="date" aria-describedby="consult-date-hint" />
        <small id="consult-date-hint" class="date-hint">
          {{ formattedIndonesianDate ? `Tanggal dipilih: ${formattedIndonesianDate}` : 'Format penanggalan mengikuti kalender Indonesia (Hari/Bulan/Tahun).' }}
        </small>
      </div>

      <div class="consult-field">
        <label for="consult-notes">Catatan Tambahan (opsional)</label>
        <textarea id="consult-notes" v-model="form.notes" class="form-control" rows="3" placeholder="Contoh: kulit sawo matang berminyak, tema rias soft glam"></textarea>
      </div>

      <div class="consult-actions">
        <button v-if="whatsappConsultUrl" class="button button-primary" type="submit">
          <AppIcon name="whatsapp" :size="18" />
          <span>Kirim via WhatsApp Resmi</span>
        </button>
        <button class="button" :class="whatsappConsultUrl ? 'button-outline' : 'button-primary'" type="button" @click="openAiConsultation">
          <AppIcon name="sparkles" :size="18" />
          <span>Tanya Asisten AI RiasKu</span>
        </button>
      </div>

      <p v-if="submitted && whatsappConsultUrl" class="notice-message notice-success" role="status">
        Pesan konsultasi telah disiapkan untuk WhatsApp resmi {{ storeSettings.settings.store_name || 'RiasKu' }}.
        Jika tab WhatsApp tidak terbuka otomatis, <a :href="whatsappConsultUrl" target="_blank" rel="noopener noreferrer">klik di sini untuk membuka WhatsApp</a>.
      </p>
      <p v-else-if="!whatsappConsultUrl" class="notice-message" role="status">
        Kontak WhatsApp admin belum diaktifkan pada Pengaturan Toko. Anda tetap dapat berkonsultasi langsung secara instan menggunakan <strong>Asisten AI RiasKu</strong> di atas.
      </p>
    </form>
  </section>
</template>

<style scoped>
.consult-form {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}

.consult-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.consult-field label {
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--c-text);
}

.date-hint {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.consult-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-3);
  margin-top: var(--s-1);
}
</style>
