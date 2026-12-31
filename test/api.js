const dmd = require('dmd')
const a = require('assert').strict

const [test, only, skip] = [new Map(), new Map(), new Map()]

const fixture = [{
  id: 'someclass',
  longname: 'someclass',
  name: 'someclass',
  kind: 'class',
  description: 'is a class'
}]

test.set('dmd.async() returns correct data', async function () {
  const result = await dmd(fixture)
  a.ok(/is a class/.test(result))
})

test.set('dmd.async() again to exercise the cache', async function () {
  const result = await dmd(fixture)
  a.ok(/is a class/.test(result))
})

test.set('dmd.async({ noCache }) returns correct data', async function () {
  const options = { noCache: true }
  const result = await dmd(fixture, options)
  a.ok(/is a class/.test(result))
})

test.set('Dmd issue #89 - Max callstack size exceeded bug', async function () {
  const templateData = [
    {
      id: 'Foo',
      longname: 'Foo',
      name: 'Foo',
      kind: 'class',
      scope: 'global',
      memberof: 'Foo',
      thisvalue: undefined,
      meta: {
        lineno: 2,
        filename: 'foo.js',
        path: '/Users/lloyd/Documents/jsdoc2md/dmd/tmp/issue-89'
      },
      order: 0
    }
  ]
  const options = {
    files: ['foo.js'],
    template: '{{#class name="Foo"}}{{>docs}}{{/class}}\n',
    noCache: true
  }
  a.doesNotReject(() => dmd(templateData, options))
})

test.set('dmd.async({ noCache }) with custom line endings', async function () {
  const options = { noCache: true, EOL: 'win32' }
  const result = await dmd(fixture, options)
  a.equal(result, '<a name="someclass"></a>\r\n\r\n## someclass\r\nis a class\r\n\r\n')
})

function paramTable (names, html = false, extra = []) {
  const data = [
    { params: [{ name: 'notes', type: { names } }] },
    { id: 'transportTime', name: 'transportTime', kind: 'typedef' },
    { id: 'note', name: 'note', kind: 'typedef' },
    { id: 'noteDuration', name: 'noteDuration', kind: 'typedef' },
    { id: 'module:audio/beat--Beat', longname: 'module:audio/beat', name: 'Beat_type', kind: 'class' },
    ...extra
  ]
  return dmd(data, {
    template: '{{#with this.[0]}}{{>params}}{{/with}}',
    noCache: true,
    'no-gfm': html
  })
}

test.set('Dmd issue #23 - link each nested collection argument in Markdown', async function () {
  const result = await paramTable(['Array.<Array.<transportTime, note, noteDuration>>'])
  const expected = '<code>Array.&lt;Array.&lt;</code>[<code>transportTime</code>](#transportTime)' +
    '<code>, </code>[<code>note</code>](#note)<code>, </code>[<code>noteDuration</code>](#noteDuration)<code>&gt;&gt;</code>'
  a.ok(result.includes('| notes | ' + expected + ' |'), result)
})

test.set('Dmd issue #23 - link type arguments in HTML, retaining unknown types and spacing', async function () {
  const result = await paramTable(['Array.<Map<unknown_type,module:audio/beat, note>>'], true)
  const expected = '<code>Array.&lt;Map&lt;unknown_type,<a href="#module_audio/beat--Beat">Beat_type</a>, ' +
    '<a href="#note">note</a>&gt;&gt;</code>'
  a.ok(result.includes('<td>' + expected + '</td>'), result)
})

test.set('Dmd issue #23 - link nested single arguments and repeated arguments', async function () {
  const result = await paramTable(['Array.<Array.<note>>', 'Pair.<note,note>'], true)
  const note = '<a href="#note">note</a>'
  const expected = '<code>Array.&lt;Array.&lt;' + note + '&gt;&gt;</code> | <code>Pair.&lt;' + note + ',' + note + '&gt;</code>'
  a.ok(result.includes('<td>' + expected + '</td>'), result)
})

test.set('Dmd issue #23 - preserve simple links, escaping and unresolved types (#51)', async function () {
  const result = await paramTable(['note', 'Array.<module:audio/beat>', 'Array.<module:cjs/human>', 'Map.<unknown_type, Other>'])
  const expected = '[<code>note</code>](#note) \\| [<code>Array.&lt;Beat\\_type&gt;</code>](#module_audio/beat--Beat)' +
    ' \\| <code>Array.&lt;module:cjs/human&gt;</code> \\| <code>Map.&lt;unknown\\_type, Other&gt;</code>'
  a.ok(result.includes('| notes | ' + expected + ' |'), result)
})

test.set('Dmd issue #23 - commas in a callback do not separate collection arguments', async function () {
  const result = await paramTable(['Array.<function(number, note, boolean)>'])
  a.ok(result.includes('| notes | <code>Array.&lt;function(number, note, boolean)&gt;</code> |'), result)
})

const quotes = [['double quotes', '"', '&quot;'], ['single quotes', "'", '&#x27;'], ['backticks', '`', '&#x60;']]
for (const [label, quote, escaped] of quotes) {
  const longname = 'palette.' + quote + 'red,note,blue' + quote
  const type = 'Array.<' + longname + '>'

  test.set('Dmd issue #23 - preserve an unknown namepath in ' + label, async function () {
    const result = await paramTable([type])
    const expected = '<code>Array.&lt;palette.' + escaped + 'red,note,blue' + escaped + '&gt;</code>'
    a.ok(result.includes('| notes | ' + expected + ' |'), result)
  })

  test.set('Dmd issue #23 - resolve the complete namepath in ' + label, async function () {
    const result = await paramTable([type], true, [{ id: 'Color', name: 'Color', kind: 'typedef', longname }])
    a.ok(result.includes('<td><code><a href="#Color">Array.&lt;Color&gt;</a></code></td>'), result)
  })
}

test.set('Dmd issue #23 - preserve literal dollars in collection arguments', async function () {
  const result = await paramTable(['Object.<string, Cost$$>'], false, [{ id: 'Cost$$', name: 'Cost$$', kind: 'typedef' }])
  const expected = '<code>Object.&lt;string, </code>[<code>Cost$$</code>](#Cost$$)<code>&gt;</code>'
  a.ok(result.includes('| notes | ' + expected + ' |'), result)
})

test.set('Dmd issue #23 - keep literal replacement characters in simple links and aliases', async function () {
  const result = await paramTable(['Cost$$', 'Array.<Types.label>'], true, [
    { id: 'Cost$$', name: 'Cost$$', kind: 'typedef' },
    { id: 'Types.label', name: 'Label$&', kind: 'typedef' }
  ])
  const expected = '<code><a href="#Cost$$">Cost$$</a></code> | <code><a href="#Types.label">Array.&lt;Label$&amp;&gt;</a></code>'
  a.ok(result.includes('<td>' + expected + '</td>'), result)
})

module.exports = { test, only, skip }
