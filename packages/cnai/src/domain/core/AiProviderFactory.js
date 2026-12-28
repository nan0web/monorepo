import { ModelError } from '@nan0web/types'
import { ModelProvider } from './ModelProvider.js'

/**
 * Converts OpenAI /responses payload into /chat/completions format for llama.cpp.
 * @param {string} rawBody
 * @returns {string}
 */
function transformLlamaCppBody(rawBody) {
	const body = JSON.parse(rawBody)
	if (!body.input) return rawBody

	const messages = body.input.map((item) => {
		const role = item.role === 'developer' ? 'system' : item.role
		const content = Array.isArray(item.content)
			? item.content.map((c) => (c.type === 'input_text' ? c.text : '')).join('')
			: item.content
		return { ...item, role, content }
	})

	return JSON.stringify({
		model: body.model,
		messages,
		temperature: body.temperature,
		top_p: body.top_p,
		max_tokens: body.max_output_tokens,
		stream: body.stream,
	})
}

/**
 * Creates an OpenAI-compatible provider configured for local llama.cpp server.
 * @param {Record<string, string | undefined>} env
 * @returns {Promise<any>}
 */
async function createLlamaCppProvider(env) {
	const baseURL = env.LLAMA_CPP_URL?.replace(/\/v1\/.*$/, '') || 'http://localhost:1234'
	const { createOpenAI } = await import('@ai-sdk/openai')
	return createOpenAI({
		apiKey: 'not-needed',
		baseURL,
		fetch: async (url, options = {}) => {
			if (String(url).includes('/responses')) {
				options.url = `${baseURL}/v1/chat/completions`
				if (options.body) {
					options.body = transformLlamaCppBody(String(options.body))
				}
			}
			return fetch(options.url || url, options)
		},
	})
}

/**
 * Creates an AI SDK provider instance by provider identifier.
 * @param {string} provider
 * @param {Record<string, string | undefined>} [env]
 * @returns {Promise<any>}
 */
export async function createAiProvider(provider, env = process.env) {
	const [pro] = provider.split('/')
	ModelProvider.validateApiKey(pro)

	switch (pro) {
		case 'openai': {
			const { createOpenAI } = await import('@ai-sdk/openai')
			return createOpenAI({ apiKey: env.OPENAI_API_KEY })
		}
		case 'cerebras': {
			const { createCerebras } = await import('@ai-sdk/cerebras')
			return createCerebras({ apiKey: env.CEREBRAS_API_KEY })
		}
		case 'huggingface': {
			const { createHuggingFace } = await import('@ai-sdk/huggingface')
			return createHuggingFace({ apiKey: env.HF_TOKEN || env.HUGGINGFACE_API_KEY })
		}
		case 'openrouter': {
			const { createOpenRouter } = await import('@openrouter/ai-sdk-provider')
			return createOpenRouter({ apiKey: env.OPENROUTER_API_KEY })
		}
		case 'llamacpp':
			return createLlamaCppProvider(env)
		case 'google': {
			const { createGoogleGenerativeAI } = await import('@ai-sdk/google')
			return createGoogleGenerativeAI({
				apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY || env.GOOGLE_API_KEY || env.GEMINI_API_KEY,
			})
		}
		case 'groq': {
			const { createGroq } = await import('@ai-sdk/groq')
			return createGroq({ apiKey: env.GROQ_API_KEY })
		}
		case 'mistral': {
			const { createMistral } = await import('@ai-sdk/mistral')
			return createMistral({ apiKey: env.MISTRAL_API_KEY })
		}
		case 'hetzner': {
			const { createOpenAI } = await import('@ai-sdk/openai')
			const openai = createOpenAI({
				apiKey: env.HETZNER_API_TOKEN || env.HETZNER_API_KEY,
				baseURL: 'https://inference.hetzner.com/v1',
			})
			return Object.assign((modelId) => openai.chat(modelId), openai)
		}
		default:
			throw new ModelError({
				provider: ModelProvider.ui.errorUnsupportedProvider,
				$provider: pro,
			})
	}
}
