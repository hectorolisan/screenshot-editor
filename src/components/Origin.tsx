import { Camera, Globe, Upload } from 'lucide-react'
import { useId, useState } from 'react'
import { captureUrl } from '../lib/extension'
import { IMAGE_TYPES, loadImage } from '../lib/image'
import { useStore } from '../lib/store'
import { buttonClass, fieldClass, iconButtonClass, Section } from './ui'

export function FileButton({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <label
      className={`cursor-pointer outline-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${className}`}
    >
      {children}
      <input
        type="file"
        accept={IMAGE_TYPES.join()}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0]
          // same file can be chosen again
          e.target.value = ''
          if (file) void loadImage(file, file.name)
        }}
      />
    </label>
  )
}

export function UrlForm({ label = '' }: { label?: string }) {
  const id = useId()
  const [url, setUrl] = useState('')
  return (
    <form
      noValidate
      className="flex w-full gap-1.5 max-lg:hidden"
      onSubmit={(e) => {
        e.preventDefault()
        captureUrl(url)
      }}
    >
      <div className={fieldClass}>
        <Globe className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <input
          id={id}
          type="url"
          value={url}
          maxLength={2048}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://tu-web.com"
          aria-label="Dirección de la web que quieres capturar"
          className="w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground"
        />
      </div>
      <button type="submit" className={label ? buttonClass : iconButtonClass} aria-label="Capturar web">
        <Camera className="size-4" aria-hidden />
        {label}
      </button>
    </form>
  )
}

export function Origin({ className = '' }: { className?: string }) {
  const action = useStore((s) => (s.image ? 'Cambiar imagen' : 'Elegir imagen'))
  return (
    <Section title="Origen" className={`min-h-0 md:max-lg:flex-none lg:flex-1 compact:flex-none ${className}`}>
      <FileButton className="flex min-h-20 flex-1 flex-col items-center justify-center gap-1 rounded-[10px] border-[1.5px] border-dashed bg-muted transition-colors hover:border-muted-foreground/50 max-md:min-h-28 compact:hidden">
        <Upload className="size-[18px]" aria-hidden />
        <span className="text-[13px] font-medium">{action}</span>
        <span className="text-[11px] text-muted-foreground">Arrastra, pega o haz clic</span>
      </FileButton>
      <div className="hidden compact:block">
        <FileButton className={`${buttonClass} w-full`}>
          <Upload className="size-4" aria-hidden />
          {action}
        </FileButton>
      </div>
      <UrlForm />
    </Section>
  )
}
