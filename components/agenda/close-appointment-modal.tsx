'use client'

import { useEffect, useState } from 'react'
import { X, Minus, Plus, Clock, Scissors, Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AgendaSlot } from '@/lib/types'
import type { ServiceOption } from '@/lib/supabase-appointments'
import { getServices } from '@/lib/supabase-appointments'
import { closeAppointment } from '@/lib/supabase-data'

const currency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const DURATION_STEP = 5 // minutos
const DURATION_MIN = 5
const DURATION_MAX = 240

interface CloseAppointmentModalProps {
  slot: AgendaSlot
  onClose: () => void
  onDone: () => void
}

export function CloseAppointmentModal({ slot, onClose, onDone }: CloseAppointmentModalProps) {
  const [services, setServices] = useState<ServiceOption[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Estado editável
  const [selectedServiceId, setSelectedServiceId] = useState(slot.serviceId || '')
  const [selectedAddonId, setSelectedAddonId] = useState<string | null>(slot.addonServiceId || null)
  const [addonRemoved, setAddonRemoved] = useState(false)
  const [duration, setDuration] = useState(slot.durationMinutes || 30)

  // Carregar lista de serviços
  useEffect(() => {
    getServices()
      .then((svcs) => {
        setServices(svcs)
        setLoading(false)
      })
      .catch((err) => {
        console.error('Erro ao carregar serviços:', err)
        setLoading(false)
      })
  }, [])

  const selectedService = services.find((s) => s.id === selectedServiceId)
  const selectedAddon = addonRemoved ? null : services.find((s) => s.id === selectedAddonId)

  // Preço final calculado
  const servicePrice = selectedService?.price || 0
  const addonPrice = selectedAddon?.price || 0
  const finalPrice = slot.isClubVisit
    ? (addonRemoved ? 0 : addonPrice)
    : servicePrice + (addonRemoved ? 0 : addonPrice)

  // Duração do serviço padrão (do serviço selecionado atualmente)
  const defaultDuration = selectedService?.duration || slot.durationMinutes || 30
  const isCustomDuration = duration !== defaultDuration

  function adjustDuration(delta: number) {
    setDuration((d) => Math.max(DURATION_MIN, Math.min(DURATION_MAX, d + delta)))
  }

  function resetDuration() {
    setDuration(defaultDuration)
  }

  // Quando muda de serviço, reseta a duração pro padrão do novo serviço
  function handleServiceChange(newId: string) {
    setSelectedServiceId(newId)
    const svc = services.find((s) => s.id === newId)
    if (svc) setDuration(svc.duration)
  }

  function handleRemoveAddon() {
    setAddonRemoved(true)
    setSelectedAddonId(null)
  }

  function handleRestoreAddon() {
    setAddonRemoved(false)
    setSelectedAddonId(slot.addonServiceId || null)
  }

  async function handleConfirm() {
    setSaving(true)
    try {
      // duration_override: null se igual ao padrão do serviço selecionado
      const durationOverride = duration !== (selectedService?.duration || 0) ? duration : null

      await closeAppointment({
        id: slot.id,
        serviceId: selectedServiceId,
        addonServiceId: addonRemoved ? null : selectedAddonId,
        addonRemoved,
        durationOverride,
        addonPrice: addonRemoved ? 0 : (slot.addonPrice || 0),
      })
      onDone()
      onClose()
    } catch (err) {
      console.error('Erro ao fechar comanda:', err)
      alert('Erro ao concluir atendimento. Tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      data-modal-overlay
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in"
    >
      <div className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-gradient-to-b from-card to-[oklch(0.19_0.009_300)] p-5 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8),0_0_0_1px_oklch(0.62_0.19_305/10%)] animate-scale-in before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-success/50 before:to-transparent">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <Scissors className="size-4 text-success" />
            Fechar comanda
          </h3>
          <button
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-all hover:bg-white/5 hover:text-foreground active:scale-90"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Info do cliente */}
        <div className="mb-4 rounded-lg border border-border bg-background/40 px-3 py-2">
          <p className="text-sm font-medium">{slot.client}</p>
          <p className="text-xs text-muted-foreground">{slot.time}</p>
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Carregando serviços...</div>
        ) : (
          <>
            {/* Serviço principal */}
            <div className="mb-4">
              <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Serviço realizado
              </label>
              <select
                value={selectedServiceId}
                onChange={(e) => handleServiceChange(e.target.value)}
                className="w-full rounded-lg border border-border bg-background/40 px-3 py-2.5 text-sm outline-none focus:border-success/60 focus:shadow-[0_0_0_3px_rgba(34,197,94,0.15)]"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {currency.format(s.price)}
                  </option>
                ))}
              </select>
            </div>

            {/* Addon */}
            {(slot.addonServiceId || slot.addonService) && (
              <div className="mb-4">
                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Serviço adicional
                </label>
                {addonRemoved ? (
                  <div className="flex items-center justify-between rounded-lg border border-dashed border-border bg-background/20 px-3 py-2.5">
                    <span className="text-sm text-muted-foreground line-through">
                      {slot.addonService || 'Addon removido'}
                    </span>
                    <button
                      onClick={handleRestoreAddon}
                      className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
                    >
                      Restaurar
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-lg border border-border bg-background/40 px-3 py-2.5">
                    <span className="text-sm">
                      {selectedAddon?.name || slot.addonService}
                      <span className="ml-1 text-muted-foreground">
                        — {currency.format(addonPrice)}
                      </span>
                    </span>
                    <button
                      onClick={handleRemoveAddon}
                      className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-danger/15 hover:text-danger"
                      title="Remover addon"
                    >
                      <Minus className="size-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Duração */}
            <div className="mb-5">
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground">
                  <Clock className="mr-1 inline size-3" />
                  Duração
                </label>
                {isCustomDuration && (
                  <button
                    onClick={resetDuration}
                    className="text-[10px] text-muted-foreground underline hover:text-foreground"
                  >
                    Restaurar padrão ({defaultDuration} min)
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => adjustDuration(-DURATION_STEP)}
                  disabled={duration <= DURATION_MIN}
                  className="grid size-10 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-white/5 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <Minus className="size-4" />
                </button>
                <div
                  className={cn(
                    'flex flex-1 items-center justify-center gap-1 rounded-lg border px-3 py-2.5 text-center text-sm font-semibold tabular-nums',
                    isCustomDuration
                      ? 'border-success/40 bg-success/10 text-success'
                      : 'border-border bg-background/40',
                  )}
                >
                  {duration} min
                </div>
                <button
                  onClick={() => adjustDuration(DURATION_STEP)}
                  disabled={duration >= DURATION_MAX}
                  className="grid size-10 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-white/5 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>

            {/* Resumo */}
            <div className="mb-5 rounded-lg border border-border bg-background/40 p-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Total</span>
                <span className="text-lg font-bold tabular-nums">{currency.format(finalPrice)}</span>
              </div>
              {slot.isClubVisit && (
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Visita de clube — cobrado somente o addon
                </p>
              )}
            </div>

            {/* Botões */}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                onClick={onClose}
                className="h-11 rounded-lg border border-border px-3.5 text-sm text-muted-foreground hover:text-foreground sm:h-auto sm:py-2"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirm}
                disabled={saving}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-success px-4 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60 sm:h-auto sm:py-2.5"
              >
                <Check className="size-4" />
                {saving ? 'Concluindo...' : 'Concluir atendimento'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
