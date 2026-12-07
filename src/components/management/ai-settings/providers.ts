import type { AiProviderKind } from '../../../services/aiSettingsService'
import claude from '../../../assets/ai-providers/claude.svg'
import openai from '../../../assets/ai-providers/openai.svg'
import gemini from '../../../assets/ai-providers/gemini.svg'
import bedrock from '../../../assets/ai-providers/bedrock.svg'
import cloudflare from '../../../assets/ai-providers/cloudflare.svg'
import compatible from '../../../assets/ai-providers/compatible.svg'

/** The providers there is one of. OpenAI-compatible ones are added by the admin, as many as needed. */
export const providers: { id: Exclude<AiProviderKind, 'compatible'>; label: string; logo: string }[] =
  [
    { id: 'anthropic', label: 'Anthropic · Claude', logo: claude },
    { id: 'openai', label: 'OpenAI', logo: openai },
    { id: 'gemini', label: 'Google Gemini', logo: gemini },
    { id: 'bedrock', label: 'Amazon Bedrock', logo: bedrock },
    { id: 'cloudflare', label: 'Cloudflare Workers AI', logo: cloudflare },
  ]

export const compatibleLogo = compatible
/** An OpenAI-compatible provider the server gives no name for. */
export const COMPATIBLE_LABEL = 'OpenAI-compatible'
export const NEW_COMPATIBLE_LABEL = 'OpenAI-compatible mới'