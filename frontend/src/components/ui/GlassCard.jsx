import { cn } from '../../lib/utils'

const VARIANT_CLASSES = {
    glass: 'aurora-glass',
    elevated: 'aurora-glass-elevated',
    readable: 'aurora-surface-readable',
}

export default function GlassCard({
    children,
    variant = 'glass',
    interactive = false,
    className = '',
    ...props
}) {
    return (
        <div
            className={cn(
                'rounded-2xl',
                VARIANT_CLASSES[variant] || VARIANT_CLASSES.glass,
                interactive && 'aurora-glass-interactive',
                className
            )}
            {...props}
        >
            {children}
        </div>
    )
}
