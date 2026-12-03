import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { useToast } from '../../components/Toast';
import { useAllTemplateItems, useTemplateMutations, useTemplates } from '../../hooks/useTemplates';

export function TemplatesList({ onOpen }: { onOpen: (id: string, name: string) => void }) {
  const toast = useToast();
  const templates = useTemplates();
  const items = useAllTemplateItems();
  const { create, remove } = useTemplateMutations();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const fail = () => toast.show("Couldn't save. Check internet and try again.", 'error');

  const close = () => {
    setCreating(false);
    setName('');
  };

  return (
    <Card aria-label="Templates" role="region" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-xl">Templates</h2>
        <Button variant="secondary" onClick={() => setCreating(true)}>
          New template
        </Button>
      </div>
      {templates.isError && (
        <p className="text-danger">Couldn't load. Check internet and refresh.</p>
      )}
      {templates.data && templates.data.length === 0 && (
        <p className="text-sm text-muted dark:text-muted-dark">
          Save a meal as a template from Today (⋯ on a meal), or make one here.
        </p>
      )}
      <ul aria-label="Template list">
        {(templates.data ?? []).map((t) => {
          const count = (items.data ?? []).filter((i) => i.template_id === t.id).length;
          return (
            <li
              key={t.id}
              className="flex items-center justify-between gap-2 border-t border-muted/20 first:border-t-0"
            >
              <button
                type="button"
                onClick={() => onOpen(t.id, t.name)}
                className="flex min-h-[44px] min-w-0 flex-1 items-center justify-between gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="truncate">{t.name}</span>
                <span className="text-sm text-muted dark:text-muted-dark">
                  {count} {count === 1 ? 'item' : 'items'}
                </span>
              </button>
              <Button
                variant="ghost"
                aria-label={`Delete template ${t.name}`}
                onClick={() => remove.mutate(t.id, { onError: fail })}
              >
                ✕
              </Button>
            </li>
          );
        })}
      </ul>

      <BottomSheet open={creating} onClose={close} title="New template">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const n = name.trim();
            if (n.length === 0) return;
            create.mutate(
              { name: n },
              {
                onSuccess: (id) => {
                  close();
                  onOpen(id, n);
                },
                onError: fail,
              },
            );
          }}
        >
          <Input
            label="Template name"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit" disabled={name.trim().length === 0} loading={create.isPending}>
            Create
          </Button>
        </form>
      </BottomSheet>
    </Card>
  );
}
