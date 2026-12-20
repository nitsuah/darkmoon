let clients = {};

export const registerPlayer = (client) => {
  clients[client.id] = {
    position: [0, 0, 0],
    rotation: [0, 0, 0],
  };
};

export const unregisterPlayer = (clientId) => {
  delete clients[clientId];
};

export const getClients = () => clients;
