import { I18nDb } from '@nan0web/i18n'
import { ModelAsApp, result, show } from '@nan0web/ui'
import { GregorianDate } from './domain/GregorianDate.js'

/**
 * OLMUI ModelAsApp for converting dates between Gregorian, 13-Month Calendar, and Maya.
 */
export class CalendarApp extends ModelAsApp {
	static alias = 'calendar'

	static UI = {
		title: 'Calendar Converter',
		errorInvalidDate: 'Invalid date format (expected YYYY-MM-DD)',
	}

	static date = {
		help: 'Gregorian date in YYYY-MM-DD',
		default: '2024-03-21',
		positional: true,
		validate: (v) => {
			try {
				GregorianDate.parse(v)
				return true
			} catch {
				return CalendarApp.UI.errorInvalidDate
			}
		},
	}

	static locale = {
		help: 'Output locale',
		/** @type {('uk' | 'en')[]} */
		options: ['uk', 'en'],
		/** @type {'uk' | 'en'} */
		default: 'uk',
	}

	/**
	 * @param {Partial<CalendarApp>} [data={}]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Gregorian date in YYYY-MM-DD */
		this.date
		/** @type {'uk' | 'en'} Output locale */
		this.locale
	}

	/**
	 * Resolves translation function via I18nDb when $db is injected.
	 * @param {Record<string, any>} [options={}]
	 * @returns {Promise<import('@nan0web/types').TFunction>}
	 */
	async _resolveT(options = {}) {
		const db = options.db || this._?.db
		if (db) {
			const i18nDb = new I18nDb({ db, locale: this.locale || 'uk' })
			await i18nDb.connect()
			return i18nDb.createT(this.locale || 'uk', '')
		}
		return this._?.t || ((k) => k)
	}

	/**
	 * Runs date conversion and yields OLMUI intents.
	 * @param {Record<string, any>} [options={}]
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run(options = {}) {
		const t = await this._resolveT(options)
		let greg
		try {
			greg = GregorianDate.parse(this.date)
		} catch {
			const message = t(CalendarApp.UI.errorInvalidDate)
			yield show(message, 'error')
			return result({ ok: false, reason: 'invalid_date', error: message })
		}

		const calendar13 = greg.toCalendar13()
		const maya = greg.toMaya()
		const formatted = calendar13.format(t)
		const mayaText = `${maya.longCount} ${maya.tzolkinNumber} ${maya.tzolkinDay} ${maya.haabDay} ${maya.haabMonth}`

		yield show(`${t(CalendarApp.UI.title)}: ${this.date} → ${formatted} | ${mayaText}`, 'info')
		return result({
			ok: true,
			data: {
				gregorian: { year: greg.year, month: greg.month, day: greg.day },
				calendar13: {
					year: calendar13.year,
					month: calendar13.month,
					day: calendar13.day,
					isDayOutOfTime: calendar13.isDayOutOfTime,
					leapDayIndex: calendar13.leapDayIndex,
				},
				maya: {
					tzolkinNumber: maya.tzolkinNumber,
					tzolkinDay: maya.tzolkinDay,
					haabDay: maya.haabDay,
					haabMonth: maya.haabMonth,
					longCount: maya.longCount,
				},
				formatted,
			},
		})
	}
}
