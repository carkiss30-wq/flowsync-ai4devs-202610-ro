import Task from '#models/task'
import User from '#models/user'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'

/**
 * Borrar una tarea por `DELETE /api/v1/tasks/:id`. La spec viva todavía no
 * tiene un requisito para esto, así que los casos salen de los criterios de
 * `docs/backlog/E2-gestion-tareas/us-borrar-tarea.md` que tocan a la API:
 * CA-1, CA-3, CA-10 y CA-11.
 */
test.group('Tasks | borrar', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  async function cuenta(email: string) {
    const user = await User.create({ fullName: 'Ada Lovelace', email, password: 'secreto123' })
    const token = await User.accessTokens.create(user)

    return { user, token: token.value!.release() }
  }

  function tareaDe(user: User, title = 'Revisar el informe') {
    return Task.create({ title, status: 'pending', assigneeId: user.id })
  }

  test('borra la tarea, responde 204 sin cuerpo y deja intactas las demás', async ({
    client,
    assert,
  }) => {
    const { user, token } = await cuenta('ada@example.com')
    const tarea = await tareaDe(user)
    const otra = await tareaDe(user, 'Otra tarea')

    const response = await client.delete(`/api/v1/tasks/${tarea.id}`).bearerToken(token)

    response.assertStatus(204)
    assert.equal(response.text(), '')
    assert.isNull(await Task.find(tarea.id))
    assert.isNotNull(await Task.find(otra.id))
  })

  test('se puede borrar la tarea de otra persona', async ({ client, assert }) => {
    const { user: responsable } = await cuenta('ada@example.com')
    const { token } = await cuenta('grace@example.com')
    const tarea = await tareaDe(responsable)

    const response = await client.delete(`/api/v1/tasks/${tarea.id}`).bearerToken(token)

    response.assertStatus(204)
    assert.isNull(await Task.find(tarea.id))
  })

  test('sin sesión responde 401 y no borra nada', async ({ client, assert }) => {
    const { user } = await cuenta('ada@example.com')
    const tarea = await tareaDe(user)

    const response = await client.delete(`/api/v1/tasks/${tarea.id}`)

    response.assertStatus(401)
    assert.isNotNull(await Task.find(tarea.id))
  })

  test('borrar una tarea ya borrada responde 404', async ({ client }) => {
    const { user, token } = await cuenta('ada@example.com')
    const tarea = await tareaDe(user)
    await tarea.delete()

    const response = await client.delete(`/api/v1/tasks/${tarea.id}`).bearerToken(token)

    response.assertStatus(404)
  })

  test('un identificador no numérico responde 404', async ({ client }) => {
    const { token } = await cuenta('ada@example.com')

    const response = await client.delete('/api/v1/tasks/abc').bearerToken(token)

    response.assertStatus(404)
  })
})
