const axios = require('axios');

const PROJECT_ID = 'logbook-system-d9872';
const API_KEY = 'AIzaSyBLxFIINzE7h3qY9oOEQXUKq2swoGT0P40';

const BASE_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

// Helper function to create document with auto-generated ID
async function createDocument(collection, data) {
  const url = `${BASE_URL}/${collection}?key=${API_KEY}`;

  // Convert data to Firestore format
  const fields = {};
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'string') {
      fields[key] = { stringValue: value };
    } else if (typeof value === 'number') {
      fields[key] = { integerValue: value.toString() };
    } else if (value instanceof Date) {
      fields[key] = { timestampValue: value.toISOString() };
    } else if (typeof value === 'object' && value !== null) {
      fields[key] = { mapValue: { fields: convertObjectToFields(value) } };
    }
  }

  try {
    const response = await axios.post(url, { fields });
    console.log(`Created document in ${collection}:`, response.data.name);
    return response.data;
  } catch (error) {
    console.error(`Error creating document in ${collection}:`, error.response?.data || error.message);
    throw error;
  }
}

// Helper function to create document with specific ID
async function createDocumentWithId(collection, docId, data) {
  const url = `${BASE_URL}/${collection}/${docId}?key=${API_KEY}`;

  // Convert data to Firestore format
  const fields = {};
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'string') {
      fields[key] = { stringValue: value };
    } else if (typeof value === 'number') {
      fields[key] = { integerValue: value.toString() };
    } else if (value instanceof Date) {
      fields[key] = { timestampValue: value.toISOString() };
    } else if (typeof value === 'object' && value !== null) {
      fields[key] = { mapValue: { fields: convertObjectToFields(value) } };
    }
  }

  try {
    const response = await axios.patch(url, { fields });
    console.log(`Created/updated document ${collection}/${docId}:`, response.data.name);
    return response.data;
  } catch (error) {
    console.error(`Error creating document ${collection}/${docId}:`, error.response?.data || error.message);
    throw error;
  }
}

function convertObjectToFields(obj) {
  const fields = {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      fields[key] = { stringValue: value };
    } else if (typeof value === 'number') {
      fields[key] = { integerValue: value.toString() };
    }
  }
  return fields;
}

// Generate sample visitor logbook data
function generateVisitorLogbookData(count = 100) {
  const visitors = [
    'John Doe', 'Jane Smith', 'Bob Wilson', 'Alice Johnson', 'Charlie Brown',
    'Diana Prince', 'Edward Norton', 'Fiona Green', 'George Lucas', 'Helen Troy',
    'Ian Malcolm', 'Julia Roberts', 'Kevin Hart', 'Laura Croft', 'Mike Tyson',
    'Nancy Drew', 'Oliver Twist', 'Paula Abdul', 'Quincy Jones', 'Rachel Green',
    'Steve Rogers', 'Tina Turner', 'Ursula Kroeber', 'Victor Frankenstein', 'Wendy Darling',
    'Xavier Charles', 'Yasmine Bleeth', 'Zachary Taylor', 'Amanda Waller', 'Brian Cox',
    'Catherine Zeta', 'David Beckham', 'Emma Watson', 'Frank Sinatra', 'Grace Kelly',
    'Harry Potter', 'Iris West', 'Jack Sparrow', 'Kate Winslet', 'Liam Neeson',
    'Megan Fox', 'Nathan Drake', 'Olivia Wilde', 'Peter Parker', 'Queen Latifah',
    'Robert Downey', 'Sarah Connor', 'Tom Hanks', 'Uma Thurman', 'Vincent Vega'
  ];

  const personsToVisit = [
    'Dr. Smith', 'Prof. Johnson', 'Dr. Williams', 'Prof. Davis', 'Dr. Miller',
    'Prof. Wilson', 'Dr. Moore', 'Prof. Taylor', 'Dr. Anderson', 'Prof. Thomas',
    'Dr. Jackson', 'Prof. White', 'Dr. Harris', 'Prof. Martin', 'Dr. Thompson'
  ];

  const purposes = [
    'Consultation', 'Meeting', 'Follow-up', 'Interview', 'Presentation',
    'Training', 'Review', 'Discussion', 'Appointment', 'Visit',
    'Assessment', 'Evaluation', 'Briefing', 'Orientation', 'Check-up'
  ];

  const data = [];
  const startDate = new Date('2024-01-01');
  const endDate = new Date('2024-12-31');

  for (let i = 0; i < count; i++) {
    const randomDate = new Date(startDate.getTime() + Math.random() * (endDate.getTime() - startDate.getTime()));
    const randomTime = new Date(0, 0, 0, Math.floor(Math.random() * 24), Math.floor(Math.random() * 60));

    data.push({
      visitorName: visitors[Math.floor(Math.random() * visitors.length)],
      personToVisit: personsToVisit[Math.floor(Math.random() * personsToVisit.length)],
      purpose: purposes[Math.floor(Math.random() * purposes.length)],
      signature: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      date: randomDate.toLocaleDateString(),
      time: randomTime.toLocaleTimeString(),
      createdAt: randomDate
    });
  }

  return data;
}

// Sample data
const sampleData = {
  visitorLogbook: generateVisitorLogbookData(100),
  feedbackResponses: [
    {
      ratings: {
        q1: '5',
        q2: '4',
        q3: '5',
        q4: '3',
        q5: '4'
      },
      comments: 'Great service and friendly staff.',
      contactDetails: 'john.doe@email.com',
      submittedAt: new Date('2024-01-15T16:00:00Z')
    },
    {
      ratings: {
        q1: '4',
        q2: '5',
        q3: '4',
        q4: '4',
        q5: '5'
      },
      comments: 'Very satisfied with the visit.',
      contactDetails: 'jane.smith@email.com',
      submittedAt: new Date('2024-01-16T17:30:00Z')
    }
  ],
  adminSettings: [
    {
      id: 'dateFilter',
      startStr: '2024-01-01',
      endStr: '2024-01-31',
      label: 'January 2024',
      savedAt: new Date('2024-01-10T09:00:00Z')
    }
  ],
  'Dr. Smith': [
    {
      visitorName: 'John Doe',
      personToVisit: 'Dr. Smith',
      purpose: 'Consultation',
      signature: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      createdAt: new Date('2024-01-15T10:30:00Z')
    },
    {
      visitorName: 'Bob Wilson',
      personToVisit: 'Dr. Smith',
      purpose: 'Follow-up',
      signature: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      createdAt: new Date('2024-01-17T11:45:00Z')
    }
  ],
  'Prof. Johnson': [
    {
      visitorName: 'Jane Smith',
      personToVisit: 'Prof. Johnson',
      purpose: 'Meeting',
      signature: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      createdAt: new Date('2024-01-16T14:15:00Z')
    }
  ]
};

async function seedData() {
  console.log('Starting data seeding...');

  try {
    // Seed visitorLogbook
    console.log('Seeding visitorLogbook...');
    for (const record of sampleData.visitorLogbook) {
      await createDocument('visitorLogbook', record);
    }

    // Seed feedbackResponses
    console.log('Seeding feedbackResponses...');
    for (const record of sampleData.feedbackResponses) {
      await createDocument('feedbackResponses', record);
    }

    // Seed adminSettings
    console.log('Seeding adminSettings...');
    for (const record of sampleData.adminSettings) {
      const { id, ...data } = record;
      await createDocumentWithId('adminSettings', id, data);
    }

    // Seed person-specific collections
    for (const [collection, records] of Object.entries(sampleData)) {
      if (collection !== 'visitorLogbook' && collection !== 'feedbackResponses' && collection !== 'adminSettings') {
        console.log(`Seeding ${collection}...`);
        for (const record of records) {
          await createDocument(collection, record);
        }
      }
    }

    console.log('Data seeding completed successfully!');
  } catch (error) {
    console.error('Error during seeding:', error);
  }
}

// Run the seeder
seedData();