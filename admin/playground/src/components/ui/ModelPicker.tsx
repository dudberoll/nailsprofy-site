import React, { useRef } from 'react';
import { Popover, RadioGroup } from 'radix-ui';
import { Check, ChevronDown, Gauge, Sparkles } from 'lucide-react';
import './ModelPicker.css';

export type PromptModel = {
  id: string;
  name: string;
  description?: string;
  efforts: string[];
  defaultEffort?: string;
};

type Props = {
  models: PromptModel[];
  value: string;
  disabled?: boolean;
  onChange: (id: string) => void;
  effort?: string;
  onEffortChange?: (effort: string) => void;
};

function label(value: string) {
  return value === 'xhigh' ? 'XHigh' : value.charAt(0).toUpperCase() + value.slice(1);
}

export function ModelPicker({ models, value, disabled, onChange, effort, onEffortChange }: Props) {
  const trigger = useRef<HTMLButtonElement>(null);
  const model = models.find((item) => item.id === value) ?? models[0];
  if (!model) return null;
  const levels = model.efforts;
  const index = Math.max(0, levels.indexOf(effort ?? model.defaultEffort ?? ''));
  const last = levels.length - 1;
  const level = levels[index];
  return (
    <Popover.Root>
      <Popover.Trigger
        ref={trigger}
        disabled={disabled}
        className="model-trigger"
        aria-label={`Выбор модели: ${model.name}${level ? ', ' + label(level) : ''}`}
      >
        <span>{model.name}</span>
        {level && <strong>{label(level)}</strong>}
        <ChevronDown size={14} aria-hidden />
      </Popover.Trigger>
      <Popover.Portal container={trigger.current?.closest<HTMLElement>('.agent-ui')}>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={12}
          collisionPadding={14}
          className="model-picker"
          aria-label="Настройки модели"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            const item = (event.target as HTMLElement).querySelector<HTMLElement>('[aria-checked=true]');
            item?.focus({ preventScroll: true });
            item?.scrollIntoView({ block: 'nearest' });
          }}
        >
          <div className="model-picker__heading">
            <Sparkles size={16} aria-hidden />
            Модель
          </div>
          <RadioGroup.Root
            className="model-picker__list"
            aria-label="Модель"
            value={model.id}
            onValueChange={onChange}
          >
            {models.map((item) => (
              <RadioGroup.Item
                key={item.id}
                value={item.id}
                title={item.description}
                className="model-picker__option"
              >
                <span>{item.name}</span>
                <RadioGroup.Indicator>
                  <Check size={16} aria-hidden />
                </RadioGroup.Indicator>
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>
          {level && (
            <div className="model-picker__effort">
              <div className="model-picker__heading">
                <Gauge size={16} aria-hidden />
                Уровень рассуждения
                <strong>{label(level)}</strong>
              </div>
              {last > 0 && (
                <div className="model-picker__scale">
                  <div className="model-picker__rail" aria-hidden>
                    <div style={{ width: (index / last) * 100 + '%' }} />
                    {levels.map((name, i) => (
                      <i key={name} data-filled={i <= index} />
                    ))}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={last}
                    step={1}
                    value={index}
                    aria-label="Уровень рассуждения"
                    aria-valuetext={label(level)}
                    onChange={(event) => onEffortChange?.(levels[event.currentTarget.valueAsNumber])}
                  />
                  <div className="model-picker__labels" aria-hidden>
                    <span>{label(levels[0])}</span>
                    {last === 2 && <span>{label(levels[1])}</span>}
                    <span>{label(levels[last])}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
