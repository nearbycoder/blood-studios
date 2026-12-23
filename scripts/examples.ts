import { mkdirSync, writeFileSync } from 'node:fs'
import { orchard } from '../src/core/sample'
import { nightMail } from '../src/core/night-mail'
import { checked } from '../server/check'

mkdirSync('examples', { recursive: true })
for (const film of [orchard(), nightMail()]) {
  const name = film.title.toLowerCase().replaceAll(' ', '-')
  const file = 'examples/' + name + '.blood.json'
  writeFileSync(file, JSON.stringify(checked(film).project, null, 2) + '\n')
  console.log(file)
}
