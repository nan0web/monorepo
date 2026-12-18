if (!process.env.NAN0_SILENCE_DEPRECATION) {
	process.emitWarning('@nan0web/ai is deprecated; use @nan0web/cnai instead.', {
		code: 'NAN0WEB_AI_DEPRECATED',
		type: 'DeprecationWarning',
	})
}

export * from '@nan0web/cnai'
