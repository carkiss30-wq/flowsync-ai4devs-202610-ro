import Task from '#models/task'
import User from '#models/user'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'

/**
 * Borrar una tarea con `DELETE /api/v1/tasks/:id`.
 *
 * `openspec/specs/tasks/spec.md` todavía no tiene un requisito de borrado, así
 * que aquí no hay scenarios que citar: los casos salen del encargo (`204` sin
 * cuerpo) y de los criterios CA-1, CA-3, CA-10 y CA-11 de la historia
 * `docs/backlog/E2-gestion-tareas/us-borrar-tarea.md`.
 */
test.group('Tasks | borrar', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  async function cuenta(client: any, email: string) {
    const user = await User.create({ fullName: 'Ada Lovelace', email, password: 'secreto123' })
    const login = await client.post('/api/v1/auth/login').json({ email, password: 'secreto123' })

    return { user, authorization: `Bearer ${login.body().data.token}` }
  }

  function tareaDe(user: User, title = 'Revisar el informe') {
    return Task.create({ title, status: 'pending', assigneeId: user.id })
  }

  test('borra solo esa tarea y responde 204 sin cuerpo', async ({ client, assert }) => {
    const { user, authorization } = await cuenta(client, 'ada@example.com')
    const tarea = await tareaDe(user)
    const otra = await tareaDe(user, 'Otra tarea')

    const response = await client
      .delete(`/api/v1/tasks/${tarea.id}`)
      .header('Authorization', authorization)

    response.assertStatus(204)
    assert.equal(response.text(), '')
    assert.isNull(await Task.find(tarea.id))
    assert.isNotNull(await Task.find(otra.id))
  })

  test('se puede borrar una tarea ajena', async ({ client, assert }) => {
    const { user: responsable } = await cuenta(client, 'ada@example.com')
    const { authorization } = await cuenta(client, 'grace@example.com')
    const tarea = await tareaDe(responsable)

    const response = await client
      .delete(`/api/v1/tasks/${tarea.id}`)
      .header('Authorization', authorization)

    response.assertStatus(204)
    assert.isNull(await Task.find(tarea.id))
  })

  test('sin sesión responde 401 y no borra nada', async ({ client, assert }) => {
    const { user } = await cuenta(client, 'ada@example.com')
    const tarea = await tareaDe(user)

    const response = await client.delete(`/api/v1/tasks/${tarea.id}`)

    response.assertStatus(401)
    assert.isNotNull(await Task.find(tarea.id))
  })

  test('borrar una tarea ya borrada responde 404', async ({ client }) => {
    const { user, authorization } = await cuenta(client, 'ada@example.com')
    const tarea = await tareaDe(user)
    await tarea.delete()

    const response = await client
      .delete(`/api/v1/tasks/${tarea.id}`)
      .header('Authorization', authorization)

    response.assertStatus(404)
  })

  test('un identificador que no es un número responde 404', async ({ client }) => {
    const { authorization } = await cuenta(client, 'ada@example.com')

    const response = await client
      .delete('/api/v1/tasks/no-es-un-id')
      .header('Authorization', authorization)

    response.assertStatus(404)
  })
})
