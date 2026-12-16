import React, {useEffect, useRef, useState} from 'react';

export interface IOSchemaItem {
  [key: string]: any;
  name?: string;
  label?: string;
  type?: string;
  required?: boolean;
  initialValue?: any;
  tooltip?: string;
  description?: string;
  extra?: string;
  col?: number;
  data?: any[];
  columns?: string[];
  modes?: number[];
  columns_rules?: number[];
  groups?: any[];
  append?: IOSchemaItem[];
  rules?: Array<{required?: boolean; message?: string}>;
  mode?: string;
  multiple?: boolean;
  text?: string;
  placeholder?: string;
}

export interface IOSchema {
  inputs?: IOSchemaItem[];
  outputs?: any[];
  params?: any[];
  resources?: Record<string, any>;
  [key: string]: any;
}

interface PreviewOption {
  label: string;
  value: string;
}

function isRequired(item: IOSchemaItem): boolean {
  if (item.required) {
    return true;
  }
  return (
    Array.isArray(item.rules) &&
    item.rules.some((rule) => Boolean(rule?.required))
  );
}

function checkDepends(depends: any, values: Record<string, any>): boolean {
  if (!depends) {
    return true;
  }
  if (Array.isArray(depends)) {
    const grouped: Record<string, any[]> = {};
    for (const condition of depends) {
      if (!condition?.name) {
        continue;
      }
      if (!grouped[condition.name]) {
        grouped[condition.name] = [];
      }
      grouped[condition.name].push(condition.value);
    }
    return Object.entries(grouped).every(([name, expected]) =>
      expected.includes(values[name]),
    );
  }
  if (depends.or) {
    return depends.or.some((condition: any) =>
      checkDepends(condition, values),
    );
  }
  if (depends.and) {
    return depends.and.every((condition: any) =>
      checkDepends(condition, values),
    );
  }
  if (depends.name) {
    return values[depends.name] === depends.value;
  }
  return true;
}

function normalizeOptions(data: any): PreviewOption[] {
  if (!Array.isArray(data)) {
    return [];
  }
  return data.map((entry, index) => {
    if (entry && typeof entry === 'object') {
      const rawValue = entry.value !== undefined ? entry.value : entry.label;
      return {
        label: String(entry.label ?? rawValue ?? ''),
        value: rawValue == null ? String(index) : String(rawValue),
      };
    }
    return {label: String(entry), value: String(entry)};
  });
}

function normalizeHex(value: any): string {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)) {
    return value;
  }
  return '#ffffff';
}

function getInitialValue(item: IOSchemaItem): any {
  const type = item.type;
  if (type === 'FileSelect' || type === 'DatasetSelect') {
    return item.initialValue && typeof item.initialValue === 'object'
      ? {...item.initialValue}
      : {};
  }
  if (type === 'ThreeColorPicker') {
    if (Array.isArray(item.initialValue)) {
      return [
        item.initialValue[0] ?? '#2166AC',
        item.initialValue[1] ?? '#FFFFFF',
        item.initialValue[2] ?? '#B2182B',
      ];
    }
    return ['#2166AC', '#FFFFFF', '#B2182B'];
  }
  if (type === 'BaseSwitch') {
    return item.initialValue === true;
  }
  if (type === 'SelectAll' || item.mode === 'multiple' || item.multiple === true) {
    if (Array.isArray(item.initialValue)) {
      return [...item.initialValue];
    }
    if (item.initialValue == null || item.initialValue === '') {
      return [];
    }
    return [item.initialValue];
  }
  return item.initialValue ?? '';
}

function buildInitialValues(schema?: IOSchema | null): Record<string, any> {
  const values: Record<string, any> = {};
  for (const item of schema?.inputs ?? []) {
    if (item?.name) {
      values[item.name] = getInitialValue(item);
    }
  }
  return values;
}

interface FieldShellProps {
  item: IOSchemaItem;
  children: React.ReactNode;
  extra?: React.ReactNode;
  label?: string;
}

function FieldShell({item, children, extra, label}: FieldShellProps) {
  const required = isRequired(item);
  const tooltip = item.tooltip || '';
  return (
    <div className="fp-field">
      <div className="fp-label-row">
        {required ? <span className="fp-required">*</span> : null}
        <span className="fp-label">{label ?? (item.label || item.name || '')}</span>
        {tooltip ? (
          <span className="fp-tooltip" title={tooltip} aria-label={tooltip}>
            ?
          </span>
        ) : null}
      </div>
      {children}
      {item.description ? <div className="fp-help">{item.description}</div> : null}
      {item.extra ? <div className="fp-extra">{item.extra}</div> : null}
      {extra}
    </div>
  );
}

interface PreviewSelectProps {
  options: PreviewOption[];
  value: any;
  onChange: (value: any) => void;
  multiple?: boolean;
  placeholder?: string;
}

function PreviewMultiSelect({
  options,
  value,
  onChange,
  placeholder,
}: Omit<PreviewSelectProps, 'multiple'>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = Array.isArray(value)
    ? value.map(String)
    : value == null || value === ''
      ? []
      : [String(value)];

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const selectedOptions = options.filter((option) =>
    selected.includes(option.value),
  );

  const toggleOption = (optionValue: string) => {
    const next = selected.includes(optionValue)
      ? selected.filter((item) => item !== optionValue)
      : [...selected, optionValue];
    onChange(next);
  };

  return (
    <div
      className={`fp-multi-select${open ? ' is-open' : ''}`}
      ref={containerRef}
    >
      <button
        type="button"
        className="fp-multi-select-trigger"
        onClick={() => setOpen((previous) => !previous)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="fp-multi-select-value">
          {selectedOptions.length > 0 ? (
            selectedOptions.map((option) => (
              <span className="fp-tag" key={option.value}>
                {option.label}
              </span>
            ))
          ) : (
            <span className="fp-multi-select-placeholder">
              {placeholder || 'Please select'}
            </span>
          )}
        </span>
        <span className="fp-multi-select-arrow" aria-hidden="true">
          ▾
        </span>
      </button>
      {open ? (
        <div
          className="fp-multi-select-dropdown"
          role="listbox"
          aria-multiselectable="true"
        >
          {options.length === 0 ? (
            <div className="fp-multi-select-empty">
              暂无可选项（选择文件后获取列）
            </div>
          ) : (
            options.map((option) => (
              <label className="fp-multi-option" key={option.value}>
                <input
                  type="checkbox"
                  checked={selected.includes(option.value)}
                  onChange={() => toggleOption(option.value)}
                />
                <span>{option.label}</span>
              </label>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}

function PreviewSelect({
  options,
  value,
  onChange,
  multiple = false,
  placeholder,
}: PreviewSelectProps) {
  if (multiple) {
    return (
      <PreviewMultiSelect
        options={options}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
      />
    );
  }

  return (
    <select
      className="fp-select"
      value={value == null ? '' : String(value)}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{placeholder || 'Please select'}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

function FileSelectPreview({
  item,
  value,
  onChange,
}: {
  item: IOSchemaItem;
  value: any;
  onChange: (value: any) => void;
}) {
  const objectValue: Record<string, any> =
    value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const setNested = (key: string, next: any) =>
    onChange({...objectValue, [key]: next});

  const columns = Array.isArray(item.columns) ? item.columns : [];
  const modes = Array.isArray(item.modes) ? item.modes : [];
  const groups = Array.isArray(item.groups) ? item.groups : [];
  const columnsRules = Array.isArray(item.columns_rules)
    ? item.columns_rules
    : [];
  const multiple = Boolean(item.multiple);
  const fileOptions = normalizeOptions(item.data);

  return (
    <div className="fp-field-group">
      <FieldShell item={item} label={`${item.label || item.name || ''} File`}>
        <div className="fp-file-row">
          <PreviewSelect
            options={fileOptions}
            value={objectValue.file}
            onChange={(next) => setNested('file', next)}
            multiple={multiple}
            placeholder={multiple ? 'Select one or more files' : 'Select file'}
          />
          <button
            type="button"
            className="fp-mini-button"
            disabled
            title="文件预览需在系统中选择文件"
          >
            Open
          </button>
          <button
            type="button"
            className="fp-mini-button"
            disabled
            title="文件列表需在系统中加载"
          >
            List
          </button>
        </div>
      </FieldShell>

      {columns.map((column, index) => {
        const columnName = String(column);
        const columnRequired = Boolean(columnsRules[index]);
        const columnMultiple = Boolean(modes[index]);
        return (
          <div className="fp-field fp-field-nested" key={`${columnName}-${index}`}>
            <div className="fp-label-row">
              {columnRequired ? <span className="fp-required">*</span> : null}
              <span className="fp-label">{columnName} Columns</span>
            </div>
            <PreviewSelect
              options={[]}
              value={objectValue[columnName]}
              onChange={(next) => setNested(columnName, next)}
              multiple={columnMultiple}
              placeholder={`Select ${columnName} ${columnMultiple ? 'columns' : 'column'}`}
            />
            {groups[index] !== 0 && groups[index] != null ? (
              <div className="fp-subfield">
                <div className="fp-label-row">
                  <span className="fp-label">{columnName} Group Name</span>
                </div>
                <input
                  className="fp-input"
                  type="text"
                  value={objectValue[`${columnName}_group`] ?? ''}
                  onChange={(event) =>
                    setNested(`${columnName}_group`, event.target.value)
                  }
                />
              </div>
            ) : null}
          </div>
        );
      })}

      {Array.isArray(item.append) && item.append.length > 0 ? (
        <div className="fp-append">
          {item.append.map((child, index) => {
            const childName = child.name || `append_${index}`;
            return (
              <AppendField
                key={`${childName}-${index}`}
                item={child}
                value={objectValue[childName]}
                onChange={(next) => setNested(childName, next)}
              />
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function AppendField({
  item,
  value,
  onChange,
}: {
  item: IOSchemaItem;
  value: any;
  onChange: (value: any) => void;
}) {
  const type = item.type || 'BaseInput';
  if (type === 'BaseSelect') {
    const multiple = item.multiple === true || item.mode === 'multiple';
    return (
      <div className="fp-field fp-field-nested">
        <div className="fp-label-row">
          {isRequired(item) ? <span className="fp-required">*</span> : null}
          <span className="fp-label">{item.label || item.name || ''}</span>
        </div>
        <PreviewSelect
          options={normalizeOptions(item.data)}
          value={value}
          onChange={onChange}
          multiple={multiple}
          placeholder={item.placeholder || 'Please select'}
        />
      </div>
    );
  }
  if (type === 'BaseTextAreaNum') {
    const text = typeof value === 'string' ? value : '';
    return (
      <div className="fp-field fp-field-nested">
        <div className="fp-label-row">
          {isRequired(item) ? <span className="fp-required">*</span> : null}
          <span className="fp-label">{item.label || item.name || ''}</span>
        </div>
        <textarea
          className="fp-textarea"
          rows={3}
          value={text}
          placeholder={item.placeholder || ''}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    );
  }
  return (
    <div className="fp-field fp-field-nested">
      <div className="fp-label-row">
        {isRequired(item) ? <span className="fp-required">*</span> : null}
        <span className="fp-label">{item.label || item.name || ''}</span>
      </div>
      <input
        className="fp-input"
        type={type === 'BaseInputNumber' ? 'number' : 'text'}
        value={value ?? ''}
        placeholder={item.placeholder || ''}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function DatasetSelectPreview({
  item,
  value,
  onChange,
}: {
  item: IOSchemaItem;
  value: any;
  onChange: (value: any) => void;
}) {
  const objectValue: Record<string, any> =
    value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const setNested = (key: string, next: any) =>
    onChange({...objectValue, [key]: next});

  const columns = Array.isArray(item.columns) ? item.columns : [];
  const columnsRules = Array.isArray(item.columns_rules)
    ? item.columns_rules
    : [];
  const datasetOptions = normalizeOptions(item.data);

  return (
    <div className="fp-field-group">
      <FieldShell item={item} label={`${item.label || item.name || ''} Dataset`}>
        <PreviewSelect
          options={datasetOptions}
          value={objectValue.dataset}
          onChange={(next) => setNested('dataset', next)}
          placeholder="Select a dataset"
        />
      </FieldShell>

      {columns.map((column, index) => {
        const columnName = String(column);
        return (
          <div className="fp-field fp-field-nested" key={`${columnName}-${index}`}>
            <div className="fp-label-row">
              {columnsRules[index] ? (
                <span className="fp-required">*</span>
              ) : null}
              <span className="fp-label">{columnName} Match Pattern</span>
            </div>
            <input
              className="fp-input"
              type="text"
              value={objectValue[columnName] ?? ''}
              placeholder="e.g. *_R1.fq.gz"
              onChange={(event) => setNested(columnName, event.target.value)}
            />
          </div>
        );
      })}

      <div className="fp-field fp-field-nested">
        <button
          type="button"
          className="fp-mini-button"
          disabled
          title="匹配预览需在系统中加载数据集"
        >
          Preview matches
        </button>
      </div>
    </div>
  );
}

function SchemaField({
  item,
  value,
  onChange,
}: {
  item: IOSchemaItem;
  value: any;
  onChange: (value: any) => void;
}) {
  const type = item.type || '';

  if (type === 'Divider') {
    return <div className="fp-divider">{item.text || ''}</div>;
  }

  if (type === 'FileSelect') {
    return <FileSelectPreview item={item} value={value} onChange={onChange} />;
  }

  if (type === 'DatasetSelect') {
    return (
      <DatasetSelectPreview item={item} value={value} onChange={onChange} />
    );
  }

  if (type === 'ThreeColorPicker') {
    const raw = Array.isArray(value)
      ? value
      : ['#2166AC', '#FFFFFF', '#B2182B'];
    const colors = [
      normalizeHex(raw[0]),
      normalizeHex(raw[1]),
      normalizeHex(raw[2]),
    ];
    const captions = ['Low', 'Middle', 'High'];
    return (
      <div className="fp-field">
        <div className="fp-label-row">
          {isRequired(item) ? <span className="fp-required">*</span> : null}
          <span className="fp-label">{item.label || item.name || ''}</span>
          <span
            className="fp-tooltip"
            title="The first color represents a low value, and the third color represents a high value."
          >
            ?
          </span>
        </div>
        <div className="fp-color-triple">
          {colors.map((color, index) => (
            <div className="fp-color-cell" key={index}>
              <input
                type="color"
                className="fp-color-input"
                value={color}
                onChange={(event) => {
                  const next = [...colors];
                  next[index] = event.target.value.toUpperCase();
                  onChange(next);
                }}
              />
              <span className="fp-color-hex">{raw[index] ?? color}</span>
              <span className="fp-color-caption">{captions[index]}</span>
            </div>
          ))}
        </div>
        {item.description ? (
          <div className="fp-help">{item.description}</div>
        ) : null}
      </div>
    );
  }

  if (type === 'BaseSwitch') {
    const checked = Boolean(value);
    return (
      <FieldShell item={item}>
        <label className="fp-switch">
          <input
            type="checkbox"
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
          />
          <span className="fp-switch-slider" />
          <span className="fp-switch-text">{checked ? 'true' : 'false'}</span>
        </label>
      </FieldShell>
    );
  }

  if (type === 'BaseSelect') {
    const multiple = item.multiple === true || item.mode === 'multiple';
    return (
      <FieldShell item={item}>
        <PreviewSelect
          options={normalizeOptions(item.data)}
          value={value}
          onChange={onChange}
          multiple={multiple}
          placeholder={item.placeholder || 'Please select'}
        />
      </FieldShell>
    );
  }

  if (type === 'SelectAll') {
    const multiple = item.mode === 'multiple' || item.multiple === true;
    const options = normalizeOptions(item.data);
    const selected = Array.isArray(value) ? value : [];
    return (
      <FieldShell item={item}>
        <PreviewSelect
          options={options}
          value={selected}
          onChange={onChange}
          multiple={multiple}
          placeholder={multiple ? 'Select options' : 'Please select'}
        />
        {multiple ? (
          <button
            type="button"
            className="fp-mini-button fp-select-all-button"
            onClick={() => onChange(options.map((option) => option.value))}
          >
            Select All ({selected.length})
          </button>
        ) : null}
      </FieldShell>
    );
  }

  if (type === 'BaseColorPicker') {
    const hex = normalizeHex(value);
    return (
      <FieldShell item={item}>
        <div className="fp-color-picker">
          <input
            type="color"
            className="fp-color-input"
            value={hex}
            onChange={(event) => onChange(event.target.value.toUpperCase())}
          />
          <input
            className="fp-input fp-color-hex-input"
            type="text"
            value={typeof value === 'string' ? value : hex}
            placeholder="#FFFFFF"
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      </FieldShell>
    );
  }

  if (type === 'BaseTextArea') {
    return (
      <FieldShell item={item}>
        <textarea
          className="fp-textarea"
          rows={4}
          value={value ?? ''}
          placeholder={item.placeholder || ''}
          onChange={(event) => onChange(event.target.value)}
        />
      </FieldShell>
    );
  }

  if (type === 'BaseTextAreaNum') {
    const text = typeof value === 'string' ? value : '';
    const count =
      text.trim() === ''
        ? 0
        : text.split(',').filter((part) => part.trim() !== '').length;
    return (
      <FieldShell
        item={item}
        extra={`A total of ${count} features are entered`}
      >
        <textarea
          className="fp-textarea"
          rows={3}
          value={text}
          placeholder={item.placeholder || ''}
          onChange={(event) => onChange(event.target.value)}
        />
      </FieldShell>
    );
  }

  if (type === 'BaseInputNumber') {
    return (
      <FieldShell item={item}>
        <input
          className="fp-input"
          type="number"
          value={value == null ? '' : value}
          placeholder={item.placeholder || ''}
          onChange={(event) => onChange(event.target.value)}
        />
      </FieldShell>
    );
  }

  if (type === 'BaseInput') {
    return (
      <FieldShell item={item}>
        <input
          className="fp-input"
          type="text"
          value={value == null ? '' : String(value)}
          placeholder={item.placeholder || ''}
          onChange={(event) => onChange(event.target.value)}
        />
      </FieldShell>
    );
  }

  return <div className="fp-unknown">未知类型 {item.type || '(empty)'}</div>;
}

export interface FormPreviewButtonProps {
  schema?: IOSchema | null;
  label?: string;
}

export default function FormPreviewButton({
  schema,
  label = '表单预览',
}: FormPreviewButtonProps) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, any>>(() =>
    buildInitialValues(schema),
  );

  const inputs = Array.isArray(schema?.inputs) ? schema!.inputs! : [];
  const schemaKey = JSON.stringify(schema ?? null);

  useEffect(() => {
    setValues(buildInitialValues(schema));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schemaKey]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const handleOpen = () => {
    setValues(buildInitialValues(schema));
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        className="form-preview-button"
        onClick={handleOpen}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M7 8h10M7 12h6M7 16h4" />
        </svg>
        {label}
      </button>

      {open ? (
        <div
          className="fp-modal-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setOpen(false);
            }
          }}
        >
          <div
            className="fp-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="form-preview-title"
          >
            <div className="fp-modal-header">
              <div>
                <div className="fp-modal-title" id="form-preview-title">
                  表单预览
                </div>
                <div className="fp-modal-subtitle">
                  根据 io_schema.json 渲染的表单字段（文件与数据下拉选项来自实际项目数据）
                </div>
              </div>
              <button
                type="button"
                className="fp-modal-close"
                onClick={() => setOpen(false)}
                aria-label="关闭"
              >
                ×
              </button>
            </div>

            <div className="fp-modal-body">
              {inputs.length === 0 ? (
                <div className="fp-empty">该脚本未定义表单输入</div>
              ) : (
                inputs.map((item, index) => {
                  if (!checkDepends(item.depends, values)) {
                    return null;
                  }
                  const name = item.name || `item_${index}`;
                  return (
                    <SchemaField
                      key={`${name}-${index}`}
                      item={item}
                      value={values[name]}
                      onChange={(next) =>
                        setValues((previous) => ({
                          ...previous,
                          [name]: next,
                        }))
                      }
                    />
                  );
                })
              )}
            </div>

            <div className="fp-modal-footer">
              <button
                type="button"
                className="fp-footer-button"
                onClick={() => setValues(buildInitialValues(schema))}
              >
                重置
              </button>
              <button
                type="button"
                className="fp-footer-button fp-footer-button-primary"
                onClick={() => setOpen(false)}
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
