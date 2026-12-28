import { EventEmitter } from 'events';
import { getConnection } from '../listener/iot-connection';
import { WsListener } from '../listener/WsListener';

jest.mock('../listener/iot-connection');

const keys = ['SqsA', 'SqsB', 'SqsC'];

const startListener = async () => {
  const connection = Object.assign(new EventEmitter(), {
    subscribe: jest.fn(),
    end: jest.fn(),
  });
  jest.mocked(getConnection).mockResolvedValue(connection as any);

  const listener = new WsListener<any>();
  await listener.start({ serverlessSpyWsUrl: 'test', scope: 'test' });
  connection.emit('connect');

  const receive = (serviceKey: string) =>
    connection.emit(
      'message',
      'topic',
      Buffer.from(
        JSON.stringify({
          id: serviceKey,
          index: 0,
          count: 1,
          data: JSON.stringify({ serviceKey, data: { serviceKey } }),
        })
      )
    );

  return { spy: listener.createProxy() as any, receive };
};

describe('waiting for several events at once', () => {
  test.each([
    ['in the order they were awaited', keys],
    ['in reverse order', [...keys].reverse()],
  ])('resolves every wait when events arrive %s', async (_, arrival) => {
    const { spy, receive } = await startListener();
    const waits = keys.map((key) => spy[`waitFor${key}`]({ timoutMs: 200 }));

    arrival.forEach(receive);

    const events = await Promise.all(waits);
    expect(events.map((event) => event.getData().serviceKey)).toEqual(keys);
  });
});
