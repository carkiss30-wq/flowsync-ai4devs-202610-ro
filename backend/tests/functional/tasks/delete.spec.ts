import Task from '#models/task'
import User from '#models/user'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'

/**
 * Borrar una tarea por la API. La spec de OpenSpec no tiene ningún requisito
 * sobre esto: los casos salen de RF-12 del PRD y de los criterios CA-1, CA-2,
 * CA-3, CA-10 y CA-11 de `docs/backlog/E2-gestion-tareas/us-borrar-tarea.md`.
 *
 * La confirmación previa (CA-4 a CA-7) es cosa de la interfaz y no se cubre aquí.
 */
test.group('Tasks | borrar', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  async function cuenta(client: any, email: string) {
    const user = await User.create({ fullName: 'Ada Lovelace', email, password: 'secreto123' })
    const login = await client.post('/api/v1/auth/login').json({ email, password: 'secreto123' })

    return { user, token: login.body().data.token as string }
  }

  function tareaDe(user: User, title = 'Revisar el informe') {
    return Task.create({ title, status: 'pending', assigneeId: user.id })
  }

  test('borrar una tarea responde 204 sin cuerpo y no toca las demás', async ({
    client,
    assert,
  }) => {
    const { user, token } = await cuenta(client, 'ada@example.com')
    const borrada = await tareaDe(user)
    const otra = await tareaDe(user, 'Preparar la demo')

    const response = await client
      .delete(`/api/v1/tasks/${borrada.id}`)
      .header('Authorization', `Bearer ${token}`)

    response.assertStatus(204)
    assert.equal(response.text() ?? '', '')
    assert.isNull(await Task.find(borrada.id))
    assert.isNotNull(await Task.find(otra.id))
  })

  test('una tarea ajena se borra igual, y desaparece también para su responsable', async ({
    client,
    assert,
  }) => {
    const ada = await cuenta(client, 'ada@example.com')
    const grace = await cuenta(client, 'grace@example.com')
    const tarea = await tareaDe(grace.user)

    const response = await client
      .delete(`/api/v1/tasks/${tarea.id}`)
      .header('Authorization', `Bearer ${ada.token}`)
    response.assertStatus(204)

    const lista = await client.get('/api/v1/tasks').header('Authorization', `Bearer ${grace.token}`)
    lista.assertStatus(200)
    const visibles = (lista.body() as any).data.map((item: any) => item.id)
    assert.notInclude(visibles, tarea.id)
  })

  test('borrar una tarea que ya no existe responde 404', async ({ client }) => {
    const { user, token } = await cuenta(client, 'ada@example.com')
    const tarea = await tareaDe(user)
    await tarea.delete()

    const response = await client
      .delete(`/api/v1/tasks/${tarea.id}`)
      .header('Authorization', `Bearer ${token}`)

    response.assertStatus(404)
  })

  test('sin sesión no se borra nada', async ({ client, assert }) => {
    const { user } = await cuenta(client, 'ada@example.com')
    const tarea = await tareaDe(user)

    const response = await client.delete(`/api/v1/tasks/${tarea.id}`)

    response.assertStatus(401)
    assert.isNotNull(await Task.find(tarea.id))
  })
})
