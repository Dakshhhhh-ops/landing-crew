import { exist, exists, find } from 'fakeorm';
exist();
exists();
find({ relations: ['user'] });
find({ relations: { user: true } });
