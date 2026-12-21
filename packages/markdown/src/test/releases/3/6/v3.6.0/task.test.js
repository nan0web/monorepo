import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { Markdown, MDSelector, MDHeading1, MDHeading2, MDHeading3, MDElement } from '../../../../../index.js'

const SAMPLE = [
	'---',
	'layer: L2',
	'locale: uk',
	'---',
	'',
	'# Platform Guide',
	'',
	'Intro paragraph.',
	'',
	'## Terms',
	'',
	'First term.',
	'',
	'Second term.',
	'',
	'Third term.',
	'',
	'---',
	'',
	'Outside rule.',
	'',
	'## Terms',
	'',
	'Alternate term.',
	'',
	'```md',
	'## Terms',
	'Fake heading inside code block',
	'```',
	'',
	'## Parent',
	'',
	'Parent intro.',
	'',
	'### Child',
	'',
	'Child body.',
	'',
	'### Other',
	'',
	'Other body.',
	'',
	'## Terms+0',
	'',
	'Literal plus section.',
].join('\n')

describe('Release v3.6.0 Contract: MDSelector', () => {
	it('returns all document children for empty selector and #content', () => {
		const md = new Markdown(SAMPLE)
		assert.deepEqual(md.select(''), md.document.children)
		assert.deepEqual(MDSelector.select(md, '#content'), md.document.children)
	})

	it('selects #vars, single field, field subset, and domain subclass projection', () => {
		class AgentDoc extends Markdown {
			constructor(input) {
				super(input)
				if (this.vars.intent === undefined) {
					const h1 = this.select('#content#H1+0')[0]
					if (h1) this.vars.intent = h1.content
				}
			}
		}

		const md = new Markdown(SAMPLE)
		assert.deepEqual(md.select('#vars'), [{ layer: 'L2', locale: 'uk' }])
		assert.deepEqual(md.select('#vars#layer'), [{ layer: 'L2' }])
		assert.deepEqual(md.select('#vars#intent'), [{}])

		const doc = new AgentDoc(SAMPLE)
		assert.equal(doc.intent, 'Platform Guide')
		assert.deepEqual(doc.select('#vars#intent'), [{ intent: 'Platform Guide' }])
		assert.deepEqual(doc.select('#vars#{layer,locale,intent}'), [
			{ layer: 'L2', locale: 'uk', intent: 'Platform Guide' },
		])
	})

	it('selects headings by level (H1-H6) with scope, +0 limit, and [index]', () => {
		const md = new Markdown(SAMPLE)
		const h1All = md.select('#content#H1')
		assert.ok(h1All[0] instanceof MDHeading1)
		assert.ok(h1All.map((el) => el.toString()).join('').includes('Intro paragraph.'))

		const h1Only = md.select('#content#H1+0')
		assert.equal(h1Only.length, 1)
		assert.ok(h1Only[0] instanceof MDHeading1)
		assert.equal(h1Only[0].content, 'Platform Guide')

		const h3All = md.select('#content#H3+0')
		assert.equal(h3All.length, 2)
		assert.ok(h3All[0] instanceof MDHeading3)
		assert.equal(h3All[0].content, 'Child')
		assert.equal(h3All[1].content, 'Other')

		const secondH2Full = md.select('#content#H2[1]')
		const secondH2Text = secondH2Full.map((el) => el.toString()).join('')
		assert.ok(secondH2Text.includes('Alternate term.'))
		assert.ok(!secondH2Text.includes('Parent intro.'))

		const secondH2 = md.select('#content#H2[1]+0')
		assert.equal(secondH2.length, 1)
		assert.ok(secondH2[0] instanceof MDHeading2)
		assert.equal(secondH2[0].content, 'Terms')

		const mdH46 = new Markdown('#### Four\n\n##### Five\n\n###### Six\n')
		assert.equal(mdH46.select('#content#H4+0')[0].content, 'Four')
		assert.equal(mdH46.select('#content#H5+0')[0].content, 'Five')
		assert.equal(mdH46.select('#content#H6+0')[0].content, 'Six')
	})

	it('selects named sections case-insensitively, respects --- and <=L boundaries, ignores code blocks, and supports +0/+N and [index]', () => {
		const md = new Markdown(SAMPLE)
		const termsOnly = md.select('#content#Terms+0')
		assert.equal(termsOnly.length, 2)
		assert.ok(termsOnly.every((el) => el instanceof MDHeading2 && el.content === 'Terms'))

		const allTerms = md.select('#content#terms')
		const termHeadings = allTerms.filter((el) => el instanceof MDHeading2 && el.content === 'Terms')
		assert.equal(termHeadings.length, 2)
		const joinedAll = allTerms.map((el) => el.toString()).join('')
		assert.ok(joinedAll.includes('First term.'))
		assert.ok(joinedAll.includes('Alternate term.'))
		assert.ok(!joinedAll.includes('Outside rule.'))
		assert.ok(!joinedAll.includes('Parent intro.'))

		const firstTerms2 = md.select('#content#Terms[0]+2')
		assert.equal(firstTerms2.length, 3)
		assert.equal(firstTerms2[0].content, 'Terms')
		assert.equal(firstTerms2[1].content, 'First term.')
		assert.equal(firstTerms2[2].content, 'Second term.')

		const secondTerms1 = md.select('#content#Terms[1]+1')
		assert.equal(secondTerms1.length, 2)
		assert.equal(secondTerms1[1].content, 'Alternate term.')
	})

	it('supports escaped literal plus in heading name', () => {
		const md = new Markdown(SAMPLE)
		const res = md.select('#content#Terms\\+0+1')
		assert.equal(res.length, 2)
		assert.equal(res[0].content, 'Terms+0')
		assert.equal(res[1].content, 'Literal plus section.')
	})

	it('supports nested Parent/Child selectors including +0 limit', () => {
		const md = new Markdown(SAMPLE)
		const child = md.select('#content#Parent/Child')
		assert.ok(child.length >= 2)
		assert.ok(child[0] instanceof MDHeading3)
		assert.equal(child[0].content, 'Child')
		const joined = child.map((el) => el.toString()).join('')
		assert.ok(joined.includes('Child body.'))
		assert.ok(!joined.includes('Other body.'))

		const childOnly = md.select('#content#Parent/Child+0')
		assert.equal(childOnly.length, 1)
		assert.equal(childOnly[0].content, 'Child')
	})

	it('supports line ranges #content#L1-L3 returning [MDElement]', () => {
		const md = new Markdown(SAMPLE)
		const range = md.select('#content#L1-L3')
		assert.equal(range.length, 1)
		assert.ok(range[0] instanceof MDElement)
		assert.equal(range[0].content, '# Platform Guide\n\nIntro paragraph.')
	})

	it('supports composite selectors joined by & and always returns an array', () => {
		const md = new Markdown(SAMPLE)
		const fallbacks = { intent: (doc) => doc.select('#content#H1+0')[0]?.content }
		const composite = md.select('#vars#{layer,intent}&#content#Terms[0]+1', { fallbacks })
		assert.ok(Array.isArray(composite))
		assert.deepEqual(composite[0], { layer: 'L2', intent: 'Platform Guide' })
		assert.equal(composite[1].content, 'Terms')
		assert.equal(composite[2].content, 'First term.')
		assert.deepEqual(md.select('#content#DoesNotExist'), [])
	})
})
