import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { paths } from '../../app/routes'
import { Button } from '../../components/Button'
import { ChoiceButton } from '../../components/ChoiceButton'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { CheckIcon } from '../../components/icons'
import { Notice } from '../../components/Notice'
import { PageLayout } from '../../components/PageLayout'
import { TextField } from '../../components/TextField'
import {
  bloodTypes,
  cardToForm,
  communicationOptions,
  parseCardForm,
  type CardField,
  type CardForm,
} from '../../lib/card'
import { NOT_INFORMED } from '../../lib/summary'
import type { HealthCard } from '../../lib/types'
import { useCard } from '../../store/card'
import { eraseAll } from '../../store/eraseAll'

export const PRIVACY_NOTE =
  'Os dados do cartão ficam só neste celular. Não vão para a internet. Quem usar este celular pode ver.'

const fieldLabels: Record<CardField, string> = {
  name: 'Nome',
  age: 'Idade',
  communication: 'Como prefiro me comunicar',
  allergies: 'Alergias',
  medicines: 'Remédios que uso',
  conditions: 'Problemas de saúde',
  bloodType: 'Tipo sanguíneo',
  emergencyContact: 'Contato de emergência',
  address: 'Endereço',
}

function CardView({ card }: { card: HealthCard }) {
  const communication = card.communication
    .map((mode) => communicationOptions.find((o) => o.value === mode)?.labelPt)
    .join(', ')
  const rows: [string, string | undefined][] = [
    [fieldLabels.name, card.name],
    [fieldLabels.age, card.age === undefined ? undefined : `${card.age} anos`],
    [fieldLabels.communication, communication],
    [fieldLabels.allergies, card.allergies],
    [fieldLabels.medicines, card.medicines],
    [fieldLabels.conditions, card.conditions],
    [fieldLabels.bloodType, card.bloodType],
    [fieldLabels.emergencyContact, card.emergencyContact],
    [fieldLabels.address, card.address],
  ]
  return (
    <dl className="divide-y-2 divide-surface rounded-2xl border-2 border-line/40 bg-paper px-4">
      {rows.map(([label, value]) => (
        <div key={label} className="py-3">
          <dt className="font-bold text-muted">{label}</dt>
          <dd className={`text-xl break-words ${value ? '' : 'text-muted italic'}`}>
            {value ?? NOT_INFORMED}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function CardEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: CardForm
  onSave: (card: HealthCard) => void
  onCancel?: () => void
}) {
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState<Partial<Record<CardField, string>>>({})
  const summaryRef = useRef<HTMLDivElement>(null)
  const bloodId = useId()
  const set =
    <K extends CardField>(field: K) =>
    (value: CardForm[K]) =>
      setForm((f) => ({ ...f, [field]: value }))

  const errorList = Object.entries(errors) as [CardField, string][]

  useEffect(() => {
    if (errorList.length > 0) summaryRef.current?.focus()
  }, [errors, errorList.length])

  const toggleCommunication = (mode: CardForm['communication'][number]) =>
    set('communication')(
      form.communication.includes(mode)
        ? form.communication.filter((m) => m !== mode)
        : [...form.communication, mode],
    )

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        const result = parseCardForm(form)
        if (result.ok) onSave(result.card)
        else setErrors(result.errors)
      }}
    >
      <Notice tone="info">
        Pode pedir ajuda a alguém para preencher. Só o nome é obrigatório.
      </Notice>

      {errorList.length > 0 && (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          className="rounded-2xl border-2 border-urgent bg-paper p-4"
        >
          <p className="font-bold text-urgent">Confira:</p>
          <ul className="mt-1 list-disc pl-6">
            {errorList.map(([field, message]) => (
              <li key={field}>
                {fieldLabels[field]}: {message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <TextField
        label={fieldLabels.name}
        value={form.name}
        onChange={set('name')}
        error={errors.name}
      />
      <TextField
        label={fieldLabels.age}
        optional
        inputMode="numeric"
        value={form.age}
        onChange={set('age')}
        error={errors.age}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-bold">{fieldLabels.communication}</legend>
        <p className="text-muted">Pode escolher mais de uma.</p>
        <ul className="choice-grid">
          {communicationOptions.map((option) => (
            <li key={option.value}>
              <ChoiceButton
                label={option.labelPt}
                selected={form.communication.includes(option.value)}
                onClick={() => toggleCommunication(option.value)}
              />
            </li>
          ))}
        </ul>
        {errors.communication && <p className="font-bold text-urgent">⚠ {errors.communication}</p>}
      </fieldset>

      <TextField
        label={fieldLabels.allergies}
        optional
        multiline
        hint="Ex.: dipirona, camarão. Se não souber, deixe em branco."
        value={form.allergies}
        onChange={set('allergies')}
        error={errors.allergies}
      />
      <TextField
        label={fieldLabels.medicines}
        optional
        multiline
        hint="Nome do remédio. A dose é opcional."
        value={form.medicines}
        onChange={set('medicines')}
        error={errors.medicines}
      />
      <TextField
        label={fieldLabels.conditions}
        optional
        multiline
        hint="Ex.: diabetes, pressão alta, asma."
        value={form.conditions}
        onChange={set('conditions')}
        error={errors.conditions}
      />

      <div className="flex flex-col gap-1">
        <label htmlFor={bloodId} className="font-bold">
          {fieldLabels.bloodType}
          <span className="font-normal text-muted"> (opcional)</span>
        </label>
        <select
          id={bloodId}
          value={form.bloodType}
          onChange={(event) => set('bloodType')(event.target.value as CardForm['bloodType'])}
          className="min-h-12 rounded-xl border-2 border-line bg-paper px-3 text-xl"
        >
          <option value="">Não sei</option>
          {bloodTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      <TextField
        label={fieldLabels.emergencyContact}
        optional
        hint="Nome e telefone de alguém para avisar."
        value={form.emergencyContact}
        onChange={set('emergencyContact')}
        error={errors.emergencyContact}
      />
      <TextField
        label={fieldLabels.address}
        optional
        multiline
        hint="Ajuda a pessoa que ligar para o 192."
        value={form.address}
        onChange={set('address')}
        error={errors.address}
      />

      <div className="flex flex-col gap-3">
        <Button type="submit" variant="confirm" size="large" icon={<CheckIcon />}>
          Salvar cartão
        </Button>
        {onCancel && (
          <Button variant="neutral" data-back="inner" onClick={onCancel}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  )
}

export function CardPage() {
  const card = useCard((s) => s.card)
  const save = useCard((s) => s.save)
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const showForm = editing || !card

  return (
    <PageLayout title="Meu cartão" backTo={paths.home}>
      {showForm ? (
        <CardEditor
          key={card ? 'edit' : 'new'}
          initial={cardToForm(card)}
          onSave={(next) => {
            save(next)
            setEditing(false)
            setJustSaved(true)
          }}
          onCancel={card ? () => setEditing(false) : undefined}
        />
      ) : (
        <>
          {justSaved && (
            <div role="status" className="rounded-2xl bg-confirm p-4 font-bold text-paper">
              ✓ Cartão salvo neste celular.
            </div>
          )}
          <CardView card={card} />
          <Button
            variant="primary"
            onClick={() => {
              setJustSaved(false)
              setEditing(true)
            }}
          >
            Editar cartão
          </Button>
        </>
      )}

      <Notice tone="info">{PRIVACY_NOTE}</Notice>

      {card && (
        <Button variant="urgent" onClick={() => setConfirmOpen(true)}>
          Apagar tudo
        </Button>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Apagar tudo?"
        confirmLabel="Sim, apagar tudo"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          eraseAll()
          setConfirmOpen(false)
          setEditing(false)
          setJustSaved(false)
          navigate(paths.home, { state: { erased: true } })
        }}
      >
        <p>Isso apaga o cartão, a queixa, as respostas e o quadro deste celular.</p>
        <p className="mt-2 font-bold">Não dá para desfazer.</p>
      </ConfirmDialog>
    </PageLayout>
  )
}
