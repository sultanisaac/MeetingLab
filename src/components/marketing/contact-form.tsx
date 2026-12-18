'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, MessageCircle, Send } from 'lucide-react';
import { contactLeadInputSchema } from '@/domain/schemas';
import type { Location } from '@/domain/schemas';
import type { z } from 'zod';
import { submitLeadAction } from '@/server/actions/leads';
import { Button } from '@/components/ui/button';
import { FieldError, FieldLabel, Input, SelectNative, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

type ContactFormValues = z.input<typeof contactLeadInputSchema>;

export function ContactForm({ locations }: { locations: Location[] }) {
  const { toast } = useToast();
  const [submittedId, setSubmittedId] = React.useState<string | null>(null);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactLeadInputSchema),
    defaultValues: {
      interest: 'tour',
      preferredLocationId: locations[1]?.id ?? locations[0]?.id ?? 'loc-kebon-sirih',
      message: '',
    },
  });

  const onSubmit = async (values: ContactFormValues) => {
    setServerError(null);
    const result = await submitLeadAction(values);
    if (!result.ok) {
      setServerError(result.error ?? 'Could not submit inquiry.');
      return;
    }
    setSubmittedId(result.leadId ?? 'submitted');
    reset();
    toast({
      title: 'Tour & inquiry logged',
      description: 'Our Jakarta team received your request (also visible inside Admin → Leads).',
      variant: 'success',
    });
  };

  if (submittedId) {
    return (
      <div className="rounded-[22px] border border-success/40 bg-neutral-0 p-7 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/15 text-success">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-xl font-bold text-navy-900">Inquiry received</h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
          Reference <span className="font-lab font-bold text-navy-900">{submittedId}</span> has
          been stored in MeetingLab and delivered to our Central Jakarta workspace advisors. A
          confirmation copy is also waiting in the Demo Inbox.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button variant="outline" onClick={() => setSubmittedId(null)}>
            Submit another inquiry
          </Button>
          <Button asChild>
            <a href="/book">Or book a room right now</a>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-4 rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 sm:p-7"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="lead-name">Full name</FieldLabel>
          <Input id="lead-name" placeholder="Dimas Pratama" {...register('name')} />
          <FieldError message={errors.name?.message} />
        </div>
        <div>
          <FieldLabel htmlFor="lead-company">Company / Entity</FieldLabel>
          <Input
            id="lead-company"
            placeholder="PT Nusantara Kreatif Digital"
            {...register('companyName')}
          />
          <FieldError message={errors.companyName?.message} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="lead-email">Work email</FieldLabel>
          <Input
            id="lead-email"
            type="email"
            placeholder="you@company.co.id"
            {...register('email')}
          />
          <FieldError message={errors.email?.message} />
        </div>
        <div>
          <FieldLabel htmlFor="lead-phone">Phone / WhatsApp</FieldLabel>
          <Input id="lead-phone" placeholder="+62 812 3456 7890" {...register('phone')} />
          <FieldError message={errors.phone?.message} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <FieldLabel htmlFor="lead-interest">Topic</FieldLabel>
          <SelectNative id="lead-interest" {...register('interest')}>
            <option value="tour">Book an in-person tour</option>
            <option value="virtual_office">Virtual Office & Domicile</option>
            <option value="meeting_rooms">Hourly / Recurring Rooms</option>
            <option value="enterprise_lab">Enterprise Lab & PKP</option>
          </SelectNative>
        </div>
        <div>
          <FieldLabel htmlFor="lead-location">Preferred hub</FieldLabel>
          <SelectNative id="lead-location" {...register('preferredLocationId')}>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.shortName}
              </option>
            ))}
          </SelectNative>
        </div>
        <div>
          <FieldLabel htmlFor="lead-date">Preferred tour date</FieldLabel>
          <Input id="lead-date" type="date" {...register('preferredTourDate')} />
        </div>
      </div>

      <div>
        <FieldLabel htmlFor="lead-message">Notes (optional)</FieldLabel>
        <Textarea
          id="lead-message"
          placeholder="Tell us about your team size, meeting frequency, or PT/PKP domicile needs..."
          {...register('message')}
        />
        <FieldError message={errors.message?.message} />
      </div>

      {serverError ? (
        <p role="alert" className="rounded-[8px] bg-danger/10 px-3.5 py-2 text-xs font-semibold text-danger">
          {serverError}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
        <Button type="submit" size="lg" disabled={isSubmitting} className="sm:flex-1">
          <Send className="h-4 w-4" />
          {isSubmitting ? 'Submitting inquiry…' : 'Request tour & quote'}
        </Button>
        <Button type="button" variant="outline" size="lg" asChild>
          <a
            href="https://wa.me/622150891202?text=Hi%20MeetingLab%20Jakarta%2C%20I%27d%20like%20to%20schedule%20a%20tour."
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle className="h-4 w-4 text-success" />
            WhatsApp Concierge
          </a>
        </Button>
      </div>
    </form>
  );
}

