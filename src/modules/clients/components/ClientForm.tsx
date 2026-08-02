import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  clientHealthLabels,
  clientHealthOptions,
  clientStatusLabels,
  clientStatuses,
  preferredContactMethodLabels,
  preferredContactMethods,
  type ClientDraft,
  type Client,
  type ClientHealth,
  type ClientStatus,
  type PreferredContactMethod,
} from '../client.types'

type ClientFormProps = {
  onSubmit: (draft: ClientDraft) => boolean
  initialClient?: Client | null
  onCancel?: () => void
}

type FormErrors = Partial<
  Record<
    | 'companyName'
    | 'firstName'
    | 'lastName'
    | 'email'
    | 'yearsInBusiness'
    | 'lastMeeting',
    string
  >
>

function optional(formData: FormData, name: string) {
  const value = String(formData.get(name) ?? '').trim()
  return value || undefined
}

function required(formData: FormData, name: string) {
  return String(formData.get(name) ?? '').trim()
}

export function ClientForm({ onSubmit, initialClient, onCancel }: ClientFormProps) {
  const [errors, setErrors] = useState<FormErrors>({})
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (!initialClient || !formRef.current) return
    const values: Record<string, unknown> = {
      ...initialClient.company, ...initialClient.primaryContact,
      ...initialClient.relationshipProfile, ...initialClient.personalProfile,
      ...initialClient.businessProfile, ...initialClient.insightRelationship,
      companyName: initialClient.company.name, status: initialClient.status,
      health: initialClient.health ?? '',
    }
    for (const [name, value] of Object.entries(values)) {
      const control = formRef.current.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null
      if (control) control.value = String(value ?? '')
    }
  }, [initialClient])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const companyName = required(formData, 'companyName')
    const firstName = required(formData, 'firstName')
    const lastName = required(formData, 'lastName')
    const email = optional(formData, 'email')
    const yearsInBusinessValue = optional(formData, 'yearsInBusiness')
    const firstMeeting = optional(formData, 'firstMeeting')
    const lastMeeting = optional(formData, 'lastMeeting')
    const nextErrors: FormErrors = {}

    if (companyName.length < 2) {
      nextErrors.companyName = 'Enter a company name with at least 2 characters.'
    }
    if (!firstName) {
      nextErrors.firstName = 'Enter the primary contact’s first name.'
    }
    if (!lastName) {
      nextErrors.lastName = 'Enter the primary contact’s last name.'
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.email = 'Enter a valid email address.'
    }
    if (
      yearsInBusinessValue &&
      (!/^\d+$/.test(yearsInBusinessValue) || Number(yearsInBusinessValue) < 0)
    ) {
      nextErrors.yearsInBusiness = 'Enter a whole number of zero or greater.'
    }
    if (firstMeeting && lastMeeting && lastMeeting < firstMeeting) {
      nextErrors.lastMeeting = 'Last meeting cannot be before the first meeting.'
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      return
    }

    const wasSaved = onSubmit({
      company: {
        name: companyName,
        dba: optional(formData, 'dba'),
        industry: optional(formData, 'industry'),
        website: optional(formData, 'website'),
        address: optional(formData, 'address'),
        city: optional(formData, 'city'),
        state: optional(formData, 'state'),
        zip: optional(formData, 'zip'),
        serviceArea: optional(formData, 'serviceArea'),
        timeZone: optional(formData, 'timeZone'),
        yearsInBusiness: yearsInBusinessValue
          ? Number(yearsInBusinessValue)
          : undefined,
      },
      primaryContact: {
        firstName,
        lastName,
        preferredName: optional(formData, 'preferredName'),
        position: optional(formData, 'position'),
        cellPhone: optional(formData, 'cellPhone'),
        officePhone: optional(formData, 'officePhone'),
        email,
        birthday: optional(formData, 'birthday'),
        anniversary: optional(formData, 'anniversary'),
        preferredContactMethod:
          (optional(formData, 'preferredContactMethod') as
            | PreferredContactMethod
            | undefined),
        bestTimeToContact: optional(formData, 'bestTimeToContact'),
        communicationFrequency: optional(formData, 'communicationFrequency'),
        preferredMeetingLocation: optional(
          formData,
          'preferredMeetingLocation',
        ),
      },
      relationshipProfile: {
        about: optional(formData, 'about'),
        serveBetter: optional(formData, 'serveBetter'),
        communicationStyle: optional(formData, 'communicationStyle'),
        favoriteTopics: optional(formData, 'favoriteTopics'),
        thingsToRemember: optional(formData, 'thingsToRemember'),
        thingsToAvoid: optional(formData, 'thingsToAvoid'),
      },
      personalProfile: {
        spouseOrPartner: optional(formData, 'spouseOrPartner'),
        children: optional(formData, 'children'),
        childrensBirthdays: optional(formData, 'childrensBirthdays'),
        pets: optional(formData, 'pets'),
        petNames: optional(formData, 'petNames'),
        favoriteSportsTeams: optional(formData, 'favoriteSportsTeams'),
        favoriteRestaurants: optional(formData, 'favoriteRestaurants'),
        favoriteCoffee: optional(formData, 'favoriteCoffee'),
        hobbies: optional(formData, 'hobbies'),
        militaryService: optional(formData, 'militaryService'),
        communityOrganizations: optional(formData, 'communityOrganizations'),
        importantDates: optional(formData, 'importantDates'),
      },
      businessProfile: {
        businessGoals: optional(formData, 'businessGoals'),
        currentChallenges: optional(formData, 'currentChallenges'),
        shortTermGoals: optional(formData, 'shortTermGoals'),
        longTermGoals: optional(formData, 'longTermGoals'),
        biggestBottleneck: optional(formData, 'biggestBottleneck'),
        growthPriorities: optional(formData, 'growthPriorities'),
        technologyComfortLevel: optional(formData, 'technologyComfortLevel'),
      },
      insightRelationship: {
        referredBy: optional(formData, 'referredBy'),
        referralSource: optional(formData, 'referralSource'),
        introducedBy: optional(formData, 'introducedBy'),
        clientSince: optional(formData, 'clientSince'),
        firstMeeting,
        lastMeeting,
        lastFollowUp: optional(formData, 'lastFollowUp'),
        notes: optional(formData, 'notes'),
      },
      status: required(formData, 'status') as ClientStatus,
      health: optional(formData, 'health') as ClientHealth | undefined,
    })

    if (wasSaved && !initialClient) {
      form.reset()
      setErrors({})
    }
    if (wasSaved && initialClient) onCancel?.()
  }

  return (
    <form ref={formRef} className="client-form" onSubmit={handleSubmit} noValidate>
      <div className="panel-heading">
        <p className="eyebrow">PEOPLE FIRST</p>
        <h3>{initialClient ? 'Edit client' : 'Add client'}</h3>
        <p>Capture what helps you know, remember, and serve this client well.</p>
      </div>

      <fieldset className="client-form-section">
        <legend>Company</legend>
        <div className="form-grid">
          <FormField label="Company name *" name="companyName" error={errors.companyName} />
          <FormField label="DBA" name="dba" />
          <FormField label="Industry" name="industry" />
          <FormField label="Website" name="website" type="url" />
          <FormField label="Address" name="address" />
          <FormField label="City" name="city" />
          <FormField label="State" name="state" />
          <FormField label="ZIP" name="zip" />
          <FormField label="Service area" name="serviceArea" />
          <FormField label="Time zone" name="timeZone" />
          <FormField label="Years in business" name="yearsInBusiness" type="number" error={errors.yearsInBusiness} />
        </div>
      </fieldset>

      <fieldset className="client-form-section">
        <legend>Primary contact</legend>
        <div className="form-grid">
          <FormField label="First name *" name="firstName" error={errors.firstName} />
          <FormField label="Last name *" name="lastName" error={errors.lastName} />
          <FormField label="Preferred name" name="preferredName" />
          <FormField label="Position" name="position" />
          <FormField label="Cell phone" name="cellPhone" type="tel" />
          <FormField label="Office phone" name="officePhone" type="tel" />
          <FormField label="Email" name="email" type="email" error={errors.email} />
          <FormField label="Birthday" name="birthday" type="date" />
          <FormField label="Anniversary" name="anniversary" type="date" />
          <label className="field">
            <span>Preferred contact method</span>
            <select name="preferredContactMethod" defaultValue="">
              <option value="">Not specified</option>
              {preferredContactMethods.map((method) => (
                <option key={method} value={method}>{preferredContactMethodLabels[method]}</option>
              ))}
            </select>
          </label>
          <FormField label="Best time to contact" name="bestTimeToContact" />
          <FormField label="Communication frequency" name="communicationFrequency" placeholder="Monthly check-in" />
          <FormField label="Preferred meeting location" name="preferredMeetingLocation" />
        </div>
      </fieldset>

      <fieldset className="client-form-section relationship-section">
        <legend>Relationship</legend>
        <p className="section-guidance">The details that help you build trust and serve the person behind the business.</p>
        <TextField label="About this client" name="about" />
        <TextField label="How can I serve this client better?" name="serveBetter" />
        <div className="form-grid">
          <TextField label="Communication style" name="communicationStyle" rows={3} />
          <TextField label="Favorite topics" name="favoriteTopics" rows={3} />
          <TextField label="Things to remember" name="thingsToRemember" rows={3} />
          <TextField label="Things to avoid" name="thingsToAvoid" rows={3} />
        </div>
      </fieldset>

      <fieldset className="client-form-section">
        <legend>Personal</legend>
        <p className="section-guidance">Optional context shared in the course of a genuine relationship.</p>
        <div className="form-grid">
          <FormField label="Spouse / partner" name="spouseOrPartner" />
          <FormField label="Children" name="children" />
          <FormField label="Children’s birthdays" name="childrensBirthdays" />
          <FormField label="Pets" name="pets" />
          <FormField label="Pet names" name="petNames" />
          <FormField label="Favorite sports teams" name="favoriteSportsTeams" />
          <FormField label="Favorite restaurants" name="favoriteRestaurants" />
          <FormField label="Favorite coffee" name="favoriteCoffee" />
          <FormField label="Hobbies" name="hobbies" />
          <FormField label="Military service" name="militaryService" />
          <FormField label="Community organizations" name="communityOrganizations" />
          <FormField label="Important dates" name="importantDates" />
        </div>
      </fieldset>

      <fieldset className="client-form-section">
        <legend>Business context</legend>
        <div className="form-grid">
          <TextField label="Business goals" name="businessGoals" rows={3} />
          <TextField label="Current challenges" name="currentChallenges" rows={3} />
          <TextField label="Short-term goals" name="shortTermGoals" rows={3} />
          <TextField label="Long-term goals" name="longTermGoals" rows={3} />
          <TextField label="Biggest bottleneck" name="biggestBottleneck" rows={3} />
          <TextField label="Growth priorities" name="growthPriorities" rows={3} />
          <TextField label="Technology comfort level" name="technologyComfortLevel" rows={3} />
        </div>
      </fieldset>

      <fieldset className="client-form-section">
        <legend>Insight relationship</legend>
        <div className="form-grid">
          <FormField label="Referred by" name="referredBy" />
          <FormField label="Referral source" name="referralSource" />
          <FormField label="Introduced by" name="introducedBy" />
          <FormField label="Client since" name="clientSince" type="date" />
          <FormField label="First meeting" name="firstMeeting" type="date" />
          <FormField label="Last meeting" name="lastMeeting" type="date" error={errors.lastMeeting} />
          <FormField label="Last follow-up" name="lastFollowUp" type="date" />
          <label className="field">
            <span>Status</span>
            <select name="status" defaultValue="active">
              {clientStatuses.map((status) => (
                <option key={status} value={status}>{clientStatusLabels[status]}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Client health</span>
            <select name="health" defaultValue="">
              <option value="">Not assessed</option>
              {clientHealthOptions.map((health) => (
                <option key={health} value={health}>{clientHealthLabels[health]}</option>
              ))}
            </select>
          </label>
        </div>
        <TextField label="Notes" name="notes" />
      </fieldset>

      <button className="primary-button" type="submit">{initialClient ? 'Update client' : 'Save client'}</button>
      {initialClient && <button className="secondary-button" type="button" onClick={onCancel}>Cancel</button>}
    </form>
  )
}

function FormField({
  label,
  name,
  type = 'text',
  placeholder,
  error,
}: {
  label: string
  name: string
  type?: string
  placeholder?: string
  error?: string
}) {
  const errorId = `${name}-error`
  return (
    <label className="field">
      <span>{label}</span>
      <input
        name={name}
        type={type}
        min={type === 'number' ? 0 : undefined}
        step={type === 'number' ? 1 : undefined}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
      {error && <small id={errorId} className="field-error">{error}</small>}
    </label>
  )
}

function TextField({
  label,
  name,
  rows = 4,
}: {
  label: string
  name: string
  rows?: number
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea name={name} rows={rows} />
    </label>
  )
}
